import { nanoid } from "nanoid";
import { getDb } from "@/lib/db";
import { ZAMP_SELLER_PROFILE } from "@config/zamp";
import type {
  CompanyCandidate,
  DraftClaimSpan,
  EvaluatedOpportunity,
  ExecutionMode,
  LlmUsageRecord,
  PersistedContact,
  PersistedDraft,
  PersistedEvidenceItem,
  PersistedSource,
  PipelineStage,
  RepResolution,
  ResearchTrack,
  RunEventRecord,
  RunListItem,
  RunOutcome,
  RunRecord,
  RunStatus,
  StageStatusSummary,
  StageVisualStatus,
  VerifiedCompany,
  VerifiedContactInput,
} from "@/lib/types";

function nowIso(): string {
  return new Date().toISOString();
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface RawRunRow {
  id: string;
  idempotency_key: string | null;
  company_input: string;
  contact_input: string | null;
  execution_mode: ExecutionMode;
  fixture_key: string | null;
  status: RunStatus;
  outcome: RunOutcome | null;
  current_stage: PipelineStage;
  resume_from_stage: PipelineStage | null;
  verified_company_json: string | null;
  disambiguation_candidates_json: string;
  decision_summary: string | null;
  why_won: string | null;
  runner_up_summary: string | null;
  actionable_next_step: string | null;
  rep_resolution_json: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

function mapRunRow(row: RawRunRow): RunRecord {
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key,
    companyInput: row.company_input,
    contactInput: row.contact_input,
    executionMode: row.execution_mode,
    fixtureKey: row.fixture_key,
    status: row.status,
    outcome: row.outcome,
    currentStage: row.current_stage,
    resumeFromStage: row.resume_from_stage,
    verifiedCompany: safeJsonParse<VerifiedCompany | null>(row.verified_company_json, null),
    disambiguationCandidates: safeJsonParse<CompanyCandidate[]>(
      row.disambiguation_candidates_json,
      []
    ),
    decisionSummary: row.decision_summary,
    whyWon: row.why_won,
    runnerUpSummary: row.runner_up_summary,
    actionableNextStep: row.actionable_next_step,
    repResolution: safeJsonParse<RepResolution | null>(row.rep_resolution_json, null),
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}

export function createRun(params: {
  companyInput: string;
  contactInput?: string | null;
  executionMode: ExecutionMode;
  fixtureKey?: string | null;
  idempotencyKey?: string | null;
  dbPath?: string;
}): { run: RunRecord; reused: boolean } {
  const db = getDb(params.dbPath);
  const cleanCompany = params.companyInput.trim();
  const cleanContact = params.contactInput?.trim() || null;
  const cleanKey = params.idempotencyKey?.trim() || null;

  if (cleanKey) {
    const existingByKey = db
      .prepare(`SELECT * FROM runs WHERE idempotency_key = ?`)
      .get(cleanKey) as RawRunRow | undefined;
    if (existingByKey) {
      return { run: mapRunRow(existingByKey), reused: true };
    }
  }

  // Prevent accidental double-submits within 15 seconds for identical active input
  const cutoffIso = new Date(Date.now() - 15_000).toISOString();
  const recentActive = db
    .prepare(
      `SELECT * FROM runs
       WHERE lower(company_input) = lower(?)
         AND COALESCE(lower(contact_input), '') = COALESCE(lower(?), '')
         AND execution_mode = ?
         AND status IN ('queued', 'running', 'needs_disambiguation', 'resuming')
         AND created_at >= ?
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .get(cleanCompany, cleanContact, params.executionMode, cutoffIso) as RawRunRow | undefined;

  if (recentActive) {
    return { run: mapRunRow(recentActive), reused: true };
  }

  const id = `run_${nanoid(10)}`;
  const now = nowIso();

  const insertTx = db.transaction(() => {
    db.prepare(
      `INSERT INTO runs (
        id, idempotency_key, company_input, contact_input, execution_mode, fixture_key,
        status, current_stage, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'queued', 'verify_company', ?, ?)`
    ).run(
      id,
      cleanKey,
      cleanCompany,
      cleanContact,
      params.executionMode,
      params.fixtureKey ?? null,
      now,
      now
    );

    db.prepare(
      `INSERT INTO run_events (run_id, stage, track, event_type, status, message, metadata_json, created_at)
       VALUES (?, 'system', NULL, 'run_queued', 'queued', ?, ?, ?)`
    ).run(
      id,
      `Queued ${params.executionMode === "live" ? "live OpenAI" : "dated fixture replay"} run for "${cleanCompany}".`,
      JSON.stringify({ executionMode: params.executionMode, contactInput: cleanContact }),
      now
    );
  });

  insertTx();
  const created = db.prepare(`SELECT * FROM runs WHERE id = ?`).get(id) as RawRunRow;
  return { run: mapRunRow(created), reused: false };
}

export function getRunById(runId: string, dbPath?: string): RunRecord | null {
  const db = getDb(dbPath);
  const row = db.prepare(`SELECT * FROM runs WHERE id = ?`).get(runId) as RawRunRow | undefined;
  return row ? mapRunRow(row) : null;
}

export function claimNextRunnableRun(workerId: string, dbPath?: string): RunRecord | null {
  const db = getDb(dbPath);
  const tx = db.transaction((): RunRecord | null => {
    const candidate = db
      .prepare(
        `SELECT * FROM runs
         WHERE status IN ('queued', 'resuming')
         ORDER BY created_at ASC
         LIMIT 1`
      )
      .get() as RawRunRow | undefined;
    if (!candidate) return null;

    const now = nowIso();
    const res = db
      .prepare(
        `UPDATE runs
         SET status = 'running', claimed_by = ?, updated_at = ?
         WHERE id = ? AND status IN ('queued', 'resuming')`
      )
      .run(workerId, now, candidate.id);

    if (res.changes === 0) return null;

    const updated = db.prepare(`SELECT * FROM runs WHERE id = ?`).get(candidate.id) as RawRunRow;
    return mapRunRow(updated);
  });

  return tx();
}

export function recoverStaleRuns(maxAgeMinutes = 5, dbPath?: string): number {
  const db = getDb(dbPath);
  const cutoff = new Date(Date.now() - maxAgeMinutes * 60_000).toISOString();
  const staleRows = db
    .prepare(`SELECT * FROM runs WHERE status = 'running' AND updated_at < ?`)
    .all(cutoff) as RawRunRow[];

  if (staleRows.length === 0) return 0;
  const now = nowIso();
  const tx = db.transaction(() => {
    for (const row of staleRows) {
      db.prepare(
        `UPDATE runs SET status = 'queued', claimed_by = NULL, updated_at = ? WHERE id = ?`
      ).run(now, row.id);
      db.prepare(
        `INSERT INTO run_events (run_id, stage, track, event_type, status, message, metadata_json, created_at)
         VALUES (?, 'system', NULL, 'worker_recovered', 'queued', ?, NULL, ?)`
      ).run(row.id, `Recovered interrupted run after worker restart.`, now);
    }
  });
  tx();
  return staleRows.length;
}

export function appendRunEvent(params: {
  runId: string;
  stage: PipelineStage | "system";
  track?: ResearchTrack | null;
  eventType: string;
  status: string;
  message: string;
  metadata?: Record<string, unknown> | null;
  dbPath?: string;
}) {
  const db = getDb(params.dbPath);
  const now = nowIso();
  db.prepare(
    `INSERT INTO run_events (run_id, stage, track, event_type, status, message, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.runId,
    params.stage,
    params.track ?? null,
    params.eventType,
    params.status,
    params.message,
    params.metadata ? JSON.stringify(params.metadata) : null,
    now
  );
  db.prepare(`UPDATE runs SET updated_at = ? WHERE id = ?`).run(now, params.runId);
}

export function updateRunState(
  runId: string,
  patch: Partial<{
    status: RunStatus;
    outcome: RunOutcome | null;
    currentStage: PipelineStage;
    resumeFromStage: PipelineStage | null;
    verifiedCompany: VerifiedCompany | null;
    disambiguationCandidates: CompanyCandidate[];
    decisionSummary: string | null;
    whyWon: string | null;
    runnerUpSummary: string | null;
    actionableNextStep: string | null;
    errorMessage: string | null;
    completedAt: string | null;
  }>,
  dbPath?: string
) {
  const db = getDb(dbPath);
  const sets: string[] = ["updated_at = ?"];
  const values: unknown[] = [nowIso()];

  if (patch.status !== undefined) {
    sets.push("status = ?");
    values.push(patch.status);
  }
  if (patch.outcome !== undefined) {
    sets.push("outcome = ?");
    values.push(patch.outcome);
  }
  if (patch.currentStage !== undefined) {
    sets.push("current_stage = ?");
    values.push(patch.currentStage);
  }
  if (patch.resumeFromStage !== undefined) {
    sets.push("resume_from_stage = ?");
    values.push(patch.resumeFromStage);
  }
  if (patch.verifiedCompany !== undefined) {
    sets.push("verified_company_json = ?");
    values.push(patch.verifiedCompany ? JSON.stringify(patch.verifiedCompany) : null);
  }
  if (patch.disambiguationCandidates !== undefined) {
    sets.push("disambiguation_candidates_json = ?");
    values.push(JSON.stringify(patch.disambiguationCandidates));
  }
  if (patch.decisionSummary !== undefined) {
    sets.push("decision_summary = ?");
    values.push(patch.decisionSummary);
  }
  if (patch.whyWon !== undefined) {
    sets.push("why_won = ?");
    values.push(patch.whyWon);
  }
  if (patch.runnerUpSummary !== undefined) {
    sets.push("runner_up_summary = ?");
    values.push(patch.runnerUpSummary);
  }
  if (patch.actionableNextStep !== undefined) {
    sets.push("actionable_next_step = ?");
    values.push(patch.actionableNextStep);
  }
  if (patch.errorMessage !== undefined) {
    sets.push("error_message = ?");
    values.push(patch.errorMessage);
  }
  if (patch.completedAt !== undefined) {
    sets.push("completed_at = ?");
    values.push(patch.completedAt);
  }

  values.push(runId);
  db.prepare(`UPDATE runs SET ${sets.join(", ")} WHERE id = ?`).run(...values);
}

export function replaceSourcesForRun(
  runId: string,
  sources: Omit<PersistedSource, "id" | "runId" | "createdAt">[],
  dbPath?: string
): PersistedSource[] {
  const db = getDb(dbPath);
  const now = nowIso();
  const persisted: PersistedSource[] = sources.map((s) => ({
    ...s,
    id: `src_${nanoid(10)}`,
    runId,
    createdAt: now,
  }));

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM sources WHERE run_id = ?`).run(runId);
    const stmt = db.prepare(
      `INSERT INTO sources (
        id, run_id, code, track, url, canonical_url, title, publisher, published_date,
        access_status, access_note, captured_text, snippet, is_official, is_duplicate,
        duplicate_of_code, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of persisted) {
      stmt.run(
        s.id,
        s.runId,
        s.code,
        s.track,
        s.url,
        s.canonicalUrl,
        s.title,
        s.publisher,
        s.publishedDate,
        s.accessStatus,
        s.accessNote,
        s.capturedText,
        s.snippet,
        s.isOfficial ? 1 : 0,
        s.isDuplicate ? 1 : 0,
        s.duplicateOfCode,
        s.createdAt
      );
    }
  });
  tx();
  return persisted;
}

export function replaceEvidenceForRun(
  runId: string,
  items: Omit<PersistedEvidenceItem, "id" | "runId" | "createdAt">[],
  dbPath?: string
): PersistedEvidenceItem[] {
  const db = getDb(dbPath);
  const now = nowIso();
  const persisted: PersistedEvidenceItem[] = items.map((e) => ({
    ...e,
    id: `ev_${nanoid(10)}`,
    runId,
    createdAt: now,
  }));

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM evidence_items WHERE run_id = ?`).run(runId);
    const stmt = db.prepare(
      `INSERT INTO evidence_items (
        id, run_id, code, source_code, source_url, publisher, source_title, track,
        epistemic_type, excerpt, supported_fact, topic_key, polarity, is_plan_or_roadmap,
        supersedes_topic, contradicts_claim, published_date, confidence, notes,
        access_status, quote_verified, quote_match_reason, superseded_by_code,
        superseding_reason, conflict_with_codes_json, unresolved_conflict, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const e of persisted) {
      stmt.run(
        e.id,
        e.runId,
        e.code,
        e.sourceCode,
        e.sourceUrl,
        e.publisher,
        e.sourceTitle,
        e.track,
        e.epistemicType,
        e.excerpt,
        e.supportedFact,
        e.topicKey,
        e.polarity,
        e.isPlanOrRoadmap ? 1 : 0,
        e.supersedesTopic,
        e.contradictsClaim,
        e.publishedDate,
        e.confidence,
        e.notes,
        e.accessStatus,
        e.quoteVerified ? 1 : 0,
        e.quoteMatchReason,
        e.supersededByCode,
        e.supersedingReason,
        JSON.stringify(e.conflictWithCodes),
        e.unresolvedConflict ? 1 : 0,
        e.createdAt
      );
    }
  });
  tx();
  return persisted;
}

export function replaceOpportunitiesForRun(
  runId: string,
  opps: Omit<EvaluatedOpportunity, "id" | "runId" | "createdAt">[],
  dbPath?: string
): EvaluatedOpportunity[] {
  const db = getDb(dbPath);
  const now = nowIso();
  const persisted: EvaluatedOpportunity[] = opps.map((o) => ({
    ...o,
    id: `opp_${nanoid(10)}`,
    runId,
    createdAt: now,
  }));

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM opportunities WHERE run_id = ?`).run(runId);
    const stmt = db.prepare(
      `INSERT INTO opportunities (
        id, run_id, rank, title, business_function, current_workflow, proposed_automated_step,
        human_controls_json, zamp_capability_id, zamp_evidence_ids_json,
        workflow_evidence_codes_json, timing_evidence_codes_json, timing_trigger_summary,
        inference_portion, existing_automation_json, suggested_contact_hint,
        eligible, score, is_selected, gates_json, decision_reason, runner_up_lost_reason,
        hold_reasons_json, actionable_next_step, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const o of persisted) {
      stmt.run(
        o.id,
        o.runId,
        o.rank,
        o.title,
        o.businessFunction,
        o.currentWorkflow,
        o.proposedAutomatedStep,
        JSON.stringify(o.humanControlsToPreserve),
        o.zampCapabilityId,
        JSON.stringify(o.zampEvidenceIds),
        JSON.stringify(o.workflowEvidenceCodes),
        JSON.stringify(o.timingEvidenceCodes),
        o.timingTriggerSummary,
        o.inferencePortion,
        JSON.stringify(o.existingAutomation),
        o.suggestedContactHint,
        o.eligible ? 1 : 0,
        o.score,
        o.isSelected ? 1 : 0,
        JSON.stringify(o.gates),
        o.decisionReason,
        o.runnerUpLostReason,
        JSON.stringify(o.holdReasons),
        o.actionableNextStep,
        o.createdAt
      );
    }
  });
  tx();
  return persisted;
}

export function replaceContactsForRun(
  runId: string,
  contacts: VerifiedContactInput[],
  dbPath?: string
): PersistedContact[] {
  const db = getDb(dbPath);
  const now = nowIso();
  const persisted: PersistedContact[] = contacts.map((c) => ({
    ...c,
    id: `cnt_${nanoid(10)}`,
    runId,
    createdAt: now,
  }));

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM contacts WHERE run_id = ?`).run(runId);
    const stmt = db.prepare(
      `INSERT INTO contacts (
        id, run_id, name, title, company_name, company_matches_target, business_unit,
        role_type, fit_status, fit_explanation, verification_evidence_codes_json,
        is_requested_contact, recommended, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of persisted) {
      stmt.run(
        c.id,
        c.runId,
        c.name,
        c.title,
        c.companyName,
        c.companyMatchesTarget ? 1 : 0,
        c.businessUnit,
        c.roleType,
        c.fitStatus,
        c.fitExplanation,
        JSON.stringify(c.verificationEvidenceCodes),
        c.isRequestedContact ? 1 : 0,
        c.recommended ? 1 : 0,
        c.createdAt
      );
    }
  });
  tx();
  return persisted;
}

export function saveDraftVersion(
  params: {
    runId: string;
    subject: string;
    body: string;
    wordCount: number;
    claims: DraftClaimSpan[];
    verificationStatus: PersistedDraft["verificationStatus"];
    verificationSummary: string;
    editedByRep: boolean;
  },
  dbPath?: string
): PersistedDraft {
  const db = getDb(dbPath);
  const row = db
    .prepare(`SELECT COALESCE(MAX(version), 0) AS max_ver FROM drafts WHERE run_id = ?`)
    .get(params.runId) as { max_ver: number };
  const nextVersion = (row?.max_ver ?? 0) + 1;
  const now = nowIso();
  const draft: PersistedDraft = {
    id: `dft_${nanoid(10)}`,
    runId: params.runId,
    version: nextVersion,
    subject: params.subject,
    body: params.body,
    wordCount: params.wordCount,
    claims: params.claims,
    verificationStatus: params.verificationStatus,
    verificationSummary: params.verificationSummary,
    editedByRep: params.editedByRep,
    repReviewed: false,
    repReviewedAt: null,
    createdAt: now,
  };

  db.prepare(
    `INSERT INTO drafts (
      id, run_id, version, subject, body, word_count, claims_json,
      verification_status, verification_summary, edited_by_rep, rep_reviewed, rep_reviewed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)`
  ).run(
    draft.id,
    draft.runId,
    draft.version,
    draft.subject,
    draft.body,
    draft.wordCount,
    JSON.stringify(draft.claims),
    draft.verificationStatus,
    draft.verificationSummary,
    draft.editedByRep ? 1 : 0,
    draft.createdAt
  );

  return draft;
}

export function updateDraftVerification(
  params: {
    draftId: string;
    claims: DraftClaimSpan[];
    verificationStatus: PersistedDraft["verificationStatus"];
    verificationSummary: string;
  },
  dbPath?: string
) {
  const db = getDb(dbPath);
  db.prepare(
    `UPDATE drafts
     SET claims_json = ?, verification_status = ?, verification_summary = ?
     WHERE id = ?`
  ).run(
    JSON.stringify(params.claims),
    params.verificationStatus,
    params.verificationSummary,
    params.draftId
  );
}

export function markDraftReviewed(draftId: string, dbPath?: string): string {
  const db = getDb(dbPath);
  const reviewedAt = nowIso();
  db.prepare(`UPDATE drafts SET rep_reviewed = 1, rep_reviewed_at = ? WHERE id = ?`).run(
    reviewedAt,
    draftId
  );
  return reviewedAt;
}

export function recordLlmUsage(
  params: {
    runId: string;
    stage: string;
    model: string;
    callKind: string;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
  },
  dbPath?: string
) {
  const db = getDb(dbPath);
  const now = nowIso();
  db.prepare(
    `INSERT INTO llm_usage (id, run_id, stage, model, call_kind, input_tokens, output_tokens, duration_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `use_${nanoid(10)}`,
    params.runId,
    params.stage,
    params.model,
    params.callKind,
    params.inputTokens,
    params.outputTokens,
    params.durationMs,
    now
  );
}

export function selectDisambiguationCandidate(
  runId: string,
  candidate: CompanyCandidate,
  dbPath?: string
) {
  const db = getDb(dbPath);
  const now = nowIso();
  const verified: VerifiedCompany = {
    name: candidate.name,
    domain: candidate.domain,
    officialUrl: candidate.officialUrl,
    industry: candidate.description,
    summary: candidate.description,
    verificationSourceUrl: candidate.officialUrl,
  };

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE runs
       SET verified_company_json = ?, status = 'resuming', resume_from_stage = 'research',
           current_stage = 'research', outcome = NULL, updated_at = ?
       WHERE id = ?`
    ).run(JSON.stringify(verified), now, runId);

    db.prepare(
      `INSERT INTO run_events (run_id, stage, track, event_type, status, message, metadata_json, created_at)
       VALUES (?, 'verify_company', NULL, 'company_disambiguated', 'completed', ?, ?, ?)`
    ).run(
      runId,
      `Rep selected ${candidate.name} (${candidate.domain}). Resuming research.`,
      JSON.stringify(candidate),
      now
    );
  });
  tx();
}

export function submitContactCorrection(
  runId: string,
  correctedContactInput: string,
  dbPath?: string
) {
  const db = getDb(dbPath);
  const now = nowIso();
  const cleanContact = correctedContactInput.trim();

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE runs
       SET contact_input = ?, status = 'resuming', resume_from_stage = 'verify_contact',
           current_stage = 'verify_contact', outcome = NULL, completed_at = NULL,
           decision_summary = NULL, actionable_next_step = NULL, updated_at = ?
       WHERE id = ?`
    ).run(cleanContact, now, runId);

    db.prepare(
      `INSERT INTO run_events (run_id, stage, track, event_type, status, message, metadata_json, created_at)
       VALUES (?, 'verify_contact', NULL, 'contact_corrected', 'resuming', ?, ?, ?)`
    ).run(
      runId,
      `Rep updated target contact to "${cleanContact}". Preserving Stages 1–3 research and resuming contact verification.`,
      JSON.stringify({ correctedContactInput: cleanContact }),
      now
    );
  });
  tx();
}

export function submitHoldResolution(
  runId: string,
  input: Omit<RepResolution, "resolvedAt">,
  dbPath?: string
) {
  const db = getDb(dbPath);
  const now = nowIso();
  const resolution: RepResolution = {
    ...input,
    note: input.note.trim(),
    contactOverride: input.contactOverride?.trim() || null,
    resolvedAt: now,
  };

  const run = getRunById(runId, dbPath);
  if (!run) {
    throw new Error(`Run ${runId} not found`);
  }

  const nextStage: PipelineStage = "draft_and_check";

  const tx = db.transaction(() => {
    // 1. Persist rep resolution + update run state to resume
    db.prepare(
      `UPDATE runs
       SET rep_resolution_json = ?,
           contact_input = COALESCE(?, contact_input),
           status = 'resuming',
           resume_from_stage = ?,
           current_stage = ?,
           outcome = NULL,
           completed_at = NULL,
           error_message = NULL,
           updated_at = ?
       WHERE id = ?`
    ).run(
      JSON.stringify(resolution),
      resolution.contactOverride,
      nextStage,
      nextStage,
      now,
      runId
    );

    // 2. If rep resolved an evidence conflict by picking a preferred evidence code, promote it & supersede conflicting siblings
    if (resolution.action === "resolve_conflict" && resolution.preferredEvidenceCode) {
      const preferred = db
        .prepare(
          `SELECT code, topic_key, conflict_with_codes_json FROM evidence_items WHERE run_id = ? AND code = ?`
        )
        .get(runId, resolution.preferredEvidenceCode) as
        | { code: string; topic_key: string; conflict_with_codes_json: string }
        | undefined;

      if (preferred) {
        db.prepare(
          `UPDATE evidence_items
           SET epistemic_type = 'fact', unresolved_conflict = 0, conflict_with_codes_json = '[]',
               notes = COALESCE(notes || ' ', '') || 'Selected by rep as authoritative.'
           WHERE run_id = ? AND code = ?`
        ).run(runId, preferred.code);

        const conflictingCodes = safeJsonParse<string[]>(preferred.conflict_with_codes_json, []);
        for (const otherCode of conflictingCodes) {
          db.prepare(
            `UPDATE evidence_items
             SET epistemic_type = 'superseded',
                 unresolved_conflict = 0,
                 superseded_by_code = ?,
                 superseding_reason = ?,
                 conflict_with_codes_json = '[]'
             WHERE run_id = ? AND code = ?`
          ).run(
            preferred.code,
            `Resolved by sales rep decision in favor of ${preferred.code}.`,
            runId,
            otherCode
          );
        }
      }
    }

    // 3. If rep supplied additional context/gap/workflow note, persist SRC-REP & EV-REP so claims are auditable
    if (resolution.note.length > 0) {
      const existingSrc = db
        .prepare(`SELECT id FROM sources WHERE run_id = ? AND code = 'SRC-REP'`)
        .get(runId) as { id: string } | undefined;

      const repUrl = run.verifiedCompany?.officialUrl || "https://localhost/rep-context";
      if (existingSrc) {
        db.prepare(
          `UPDATE sources SET captured_text = ?, snippet = ?, created_at = ? WHERE id = ?`
        ).run(resolution.note, resolution.note, now, existingSrc.id);
      } else {
        db.prepare(
          `INSERT INTO sources (
            id, run_id, code, track, url, canonical_url, title, publisher, published_date,
            access_status, access_note, captured_text, snippet, is_official, is_duplicate,
            duplicate_of_code, created_at
          ) VALUES (?, ?, 'SRC-REP', 'workflow', ?, ?, 'Sales Rep Provided Context', 'Sales Rep Note', ?, 'captured', NULL, ?, ?, 1, 0, NULL, ?)`
        ).run(
          `src_${nanoid(10)}`,
          runId,
          repUrl,
          repUrl,
          now.slice(0, 10),
          resolution.note,
          resolution.note,
          now
        );
      }

      const existingEv = db
        .prepare(`SELECT id FROM evidence_items WHERE run_id = ? AND code = 'EV-REP'`)
        .get(runId) as { id: string } | undefined;

      if (existingEv) {
        db.prepare(
          `UPDATE evidence_items SET excerpt = ?, supported_fact = ?, created_at = ? WHERE id = ?`
        ).run(resolution.note, `Rep context: ${resolution.note}`, now, existingEv.id);
      } else {
        db.prepare(
          `INSERT INTO evidence_items (
            id, run_id, code, source_code, source_url, publisher, source_title, track,
            epistemic_type, excerpt, supported_fact, topic_key, polarity, is_plan_or_roadmap,
            supersedes_topic, contradicts_claim, published_date, confidence, notes,
            access_status, quote_verified, quote_match_reason, superseded_by_code,
            superseding_reason, conflict_with_codes_json, unresolved_conflict, created_at
          ) VALUES (?, ?, 'EV-REP', 'SRC-REP', ?, 'Sales Rep Note', 'Sales Rep Provided Context', 'workflow', 'fact', ?, ?, 'rep_provided_context', 'supports', 0, NULL, NULL, ?, 'high', 'Added by sales rep to resolve hold.', 'captured', 1, 'Rep-supplied context verified verbatim.', NULL, NULL, '[]', 0, ?)`
        ).run(
          `ev_${nanoid(10)}`,
          runId,
          repUrl,
          resolution.note,
          `Rep context: ${resolution.note}`,
          now.slice(0, 10),
          now
        );
      }
    }

    // 4. Audit event
    const actionLabel = resolution.action.replace(/_/g, " ");
    db.prepare(
      `INSERT INTO run_events (run_id, stage, track, event_type, status, message, metadata_json, created_at)
       VALUES (?, ?, NULL, 'rep_hold_resolved', 'resuming', ?, ?, ?)`
    ).run(
      runId,
      nextStage,
      `Rep resolved hold (${actionLabel})${resolution.note ? `: "${resolution.note}"` : ""}. Generating draft.`,
      JSON.stringify(resolution),
      now
    );
  });
  tx();
}

export function deriveStageStatuses(
  run: RunRecord,
  events: RunEventRecord[]
): StageStatusSummary[] {
  const ordered: Array<{ stage: PipelineStage; label: string }> = [
    { stage: "verify_company", label: "Verify company" },
    { stage: "research", label: "Research" },
    { stage: "compare_opportunities", label: "Compare opportunities" },
    { stage: "verify_contact", label: "Verify contact" },
    { stage: "draft_and_check", label: "Draft and check" },
  ];

  const latestByStage = new Map<PipelineStage, RunEventRecord>();
  for (const ev of events) {
    if (ev.stage !== "system") {
      latestByStage.set(ev.stage, ev);
    }
  }

  return ordered.map(({ stage, label }) => {
    const ev = latestByStage.get(stage);
    if (!ev) {
      return {
        stage,
        label,
        status: run.currentStage === stage && run.status === "running" ? "running" : "pending",
        detail: "Waiting",
      };
    }

    let status: StageVisualStatus = "pending";
    if (ev.status === "completed") status = "completed";
    else if (ev.status === "running" || ev.status === "resuming") status = "running";
    else if (ev.status === "warning" || ev.status === "partial_failure") status = "warning";
    else if (ev.status === "held") status = "held";
    else if (ev.status === "failed") status = "failed";
    else if (ev.status === "needs_input" || ev.status === "needs_disambiguation") {
      status = "needs_input";
    }

    return {
      stage,
      label,
      status,
      detail: ev.message,
    };
  });
}

export function getRunDetail(runId: string, dbPath?: string) {
  const db = getDb(dbPath);
  const run = getRunById(runId, dbPath);
  if (!run) return null;

  const eventRows = db
    .prepare(`SELECT * FROM run_events WHERE run_id = ? ORDER BY id ASC`)
    .all(runId) as Array<{
    id: number;
    run_id: string;
    stage: PipelineStage | "system";
    track: ResearchTrack | null;
    event_type: string;
    status: string;
    message: string;
    metadata_json: string | null;
    created_at: string;
  }>;

  const events: RunEventRecord[] = eventRows.map((r) => ({
    id: r.id,
    runId: r.run_id,
    stage: r.stage,
    track: r.track,
    eventType: r.event_type,
    status: r.status,
    message: r.message,
    metadata: safeJsonParse<Record<string, unknown> | null>(r.metadata_json, null),
    createdAt: r.created_at,
  }));

  const sourceRows = db
    .prepare(`SELECT * FROM sources WHERE run_id = ? ORDER BY code ASC`)
    .all(runId) as Array<Record<string, unknown>>;

  const sources: PersistedSource[] = sourceRows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    code: String(r.code),
    track: r.track as ResearchTrack,
    url: String(r.url),
    canonicalUrl: String(r.canonical_url),
    title: String(r.title),
    publisher: String(r.publisher),
    publishedDate: (r.published_date as string | null) ?? null,
    accessStatus: r.access_status as PersistedSource["accessStatus"],
    accessNote: (r.access_note as string | null) ?? null,
    capturedText: (r.captured_text as string | null) ?? null,
    snippet: (r.snippet as string | null) ?? null,
    isOfficial: Boolean(r.is_official),
    isDuplicate: Boolean(r.is_duplicate),
    duplicateOfCode: (r.duplicate_of_code as string | null) ?? null,
    createdAt: String(r.created_at),
  }));

  const evidenceRows = db
    .prepare(`SELECT * FROM evidence_items WHERE run_id = ? ORDER BY code ASC`)
    .all(runId) as Array<Record<string, unknown>>;

  const evidenceItems: PersistedEvidenceItem[] = evidenceRows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    code: String(r.code),
    sourceCode: String(r.source_code),
    sourceUrl: String(r.source_url),
    publisher: String(r.publisher),
    sourceTitle: String(r.source_title),
    track: r.track as ResearchTrack,
    epistemicType: r.epistemic_type as PersistedEvidenceItem["epistemicType"],
    excerpt: String(r.excerpt),
    supportedFact: String(r.supported_fact),
    topicKey: String(r.topic_key),
    polarity: r.polarity as PersistedEvidenceItem["polarity"],
    isPlanOrRoadmap: Boolean(r.is_plan_or_roadmap),
    supersedesTopic: (r.supersedes_topic as string | null) ?? null,
    contradictsClaim: (r.contradicts_claim as string | null) ?? null,
    publishedDate: (r.published_date as string | null) ?? null,
    confidence: r.confidence as PersistedEvidenceItem["confidence"],
    notes: (r.notes as string | null) ?? null,
    accessStatus: r.access_status as PersistedEvidenceItem["accessStatus"],
    quoteVerified: Boolean(r.quote_verified),
    quoteMatchReason: String(r.quote_match_reason),
    supersededByCode: (r.superseded_by_code as string | null) ?? null,
    supersedingReason: (r.superseding_reason as string | null) ?? null,
    conflictWithCodes: safeJsonParse<string[]>(r.conflict_with_codes_json as string, []),
    unresolvedConflict: Boolean(r.unresolved_conflict),
    createdAt: String(r.created_at),
  }));

  const oppRows = db
    .prepare(`SELECT * FROM opportunities WHERE run_id = ? ORDER BY rank ASC`)
    .all(runId) as Array<Record<string, unknown>>;

  const opportunities: EvaluatedOpportunity[] = oppRows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    rank: Number(r.rank),
    title: String(r.title),
    businessFunction: String(r.business_function),
    currentWorkflow: String(r.current_workflow),
    proposedAutomatedStep: String(r.proposed_automated_step),
    humanControlsToPreserve: safeJsonParse<string[]>(r.human_controls_json as string, []),
    zampCapabilityId: String(r.zamp_capability_id),
    zampEvidenceIds: safeJsonParse<string[]>(r.zamp_evidence_ids_json as string, []),
    workflowEvidenceCodes: safeJsonParse<string[]>(
      r.workflow_evidence_codes_json as string,
      []
    ),
    timingEvidenceCodes: safeJsonParse<string[]>(r.timing_evidence_codes_json as string, []),
    timingTriggerSummary: String(r.timing_trigger_summary),
    inferencePortion: String(r.inference_portion),
    existingAutomation: safeJsonParse(r.existing_automation_json as string, {
      status: "none_found" as const,
      summary: "",
      evidenceCodes: [],
      liveDate: null,
      deploymentStage: "none" as const,
      remainingGapSummary: null,
      remainingGapEvidenceCodes: [],
    }),
    suggestedContactHint: String(r.suggested_contact_hint),
    eligible: Boolean(r.eligible),
    score: Number(r.score),
    isSelected: Boolean(r.is_selected),
    gates: safeJsonParse(r.gates_json as string, []),
    decisionReason: String(r.decision_reason),
    runnerUpLostReason: (r.runner_up_lost_reason as string | null) ?? null,
    holdReasons: safeJsonParse<string[]>(r.hold_reasons_json as string, []),
    actionableNextStep: (r.actionable_next_step as string | null) ?? null,
    createdAt: String(r.created_at),
  }));

  const contactRows = db
    .prepare(`SELECT * FROM contacts WHERE run_id = ? ORDER BY recommended DESC, is_requested_contact DESC`)
    .all(runId) as Array<Record<string, unknown>>;

  const contacts: PersistedContact[] = contactRows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    name: String(r.name),
    title: String(r.title),
    companyName: String(r.company_name),
    companyMatchesTarget: Boolean(r.company_matches_target),
    businessUnit: String(r.business_unit),
    roleType: r.role_type as PersistedContact["roleType"],
    fitStatus: r.fit_status as PersistedContact["fitStatus"],
    fitExplanation: String(r.fit_explanation),
    verificationEvidenceCodes: safeJsonParse<string[]>(
      r.verification_evidence_codes_json as string,
      []
    ),
    isRequestedContact: Boolean(r.is_requested_contact),
    recommended: Boolean(r.recommended),
    createdAt: String(r.created_at),
  }));

  const draftRows = db
    .prepare(`SELECT * FROM drafts WHERE run_id = ? ORDER BY version DESC`)
    .all(runId) as Array<Record<string, unknown>>;

  const drafts: PersistedDraft[] = draftRows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    version: Number(r.version),
    subject: String(r.subject),
    body: String(r.body),
    wordCount: Number(r.word_count),
    claims: safeJsonParse<DraftClaimSpan[]>(r.claims_json as string, []),
    verificationStatus: r.verification_status as PersistedDraft["verificationStatus"],
    verificationSummary: String(r.verification_summary),
    editedByRep: Boolean(r.edited_by_rep),
    repReviewed: Boolean(r.rep_reviewed),
    repReviewedAt: (r.rep_reviewed_at as string | null) ?? null,
    createdAt: String(r.created_at),
  }));

  const usageRows = db
    .prepare(`SELECT * FROM llm_usage WHERE run_id = ? ORDER BY created_at ASC`)
    .all(runId) as Array<Record<string, unknown>>;

  const usage: LlmUsageRecord[] = usageRows.map((r) => ({
    id: String(r.id),
    runId: String(r.run_id),
    stage: String(r.stage),
    model: String(r.model),
    callKind: String(r.call_kind),
    inputTokens: Number(r.input_tokens),
    outputTokens: Number(r.output_tokens),
    durationMs: Number(r.duration_ms),
    createdAt: String(r.created_at),
  }));

  return {
    run,
    events,
    sources,
    evidenceItems,
    zampSources: ZAMP_SELLER_PROFILE.sources,
    zampCapabilities: ZAMP_SELLER_PROFILE.capabilities,
    opportunities,
    contacts,
    drafts,
    usage,
    stageStatuses: deriveStageStatuses(run, events),
  };
}

export function listRuns(
  filters?: { q?: string; status?: string; limit?: number },
  dbPath?: string
): RunListItem[] {
  const db = getDb(dbPath);
  const rows = db
    .prepare(`SELECT * FROM runs ORDER BY created_at DESC LIMIT ?`)
    .all(filters?.limit ?? 100) as RawRunRow[];

  const items: RunListItem[] = rows.map((row) => {
    const run = mapRunRow(row);
    const chosenOpp = db
      .prepare(
        `SELECT title FROM opportunities WHERE run_id = ? ORDER BY is_selected DESC, rank ASC LIMIT 1`
      )
      .get(run.id) as { title: string } | undefined;

    const contact = db
      .prepare(
        `SELECT name, title, role_type FROM contacts WHERE run_id = ? ORDER BY recommended DESC, is_requested_contact DESC LIMIT 1`
      )
      .get(run.id) as { name: string; title: string; role_type: PersistedContact["roleType"] } | undefined;

    const latestDraft = db
      .prepare(
        `SELECT rep_reviewed, verification_status FROM drafts WHERE run_id = ? ORDER BY version DESC LIMIT 1`
      )
      .get(run.id) as
      | { rep_reviewed: number; verification_status: PersistedDraft["verificationStatus"] }
      | undefined;

    return {
      id: run.id,
      companyInput: run.companyInput,
      verifiedCompanyName: run.verifiedCompany?.name ?? null,
      verifiedDomain: run.verifiedCompany?.domain ?? null,
      contactInput: run.contactInput,
      executionMode: run.executionMode,
      status: run.status,
      outcome: run.outcome,
      chosenWorkflow: chosenOpp?.title ?? null,
      verifiedContactName: contact?.name ?? null,
      verifiedContactTitle: contact?.title ?? null,
      verifiedContactRoleType: contact?.role_type ?? null,
      repReviewed: Boolean(latestDraft?.rep_reviewed),
      draftVerificationStatus: latestDraft?.verification_status ?? null,
      createdAt: run.createdAt,
      completedAt: run.completedAt,
    };
  });

  return items.filter((item) => {
    if (filters?.status && filters.status !== "all") {
      if (filters.status === "held") {
        if (!item.outcome?.startsWith("held_")) return false;
      } else if (filters.status === "ready") {
        if (item.outcome !== "ready") return false;
      } else if (item.status !== filters.status) {
        return false;
      }
    }
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      const hay = [
        item.companyInput,
        item.verifiedCompanyName ?? "",
        item.verifiedDomain ?? "",
        item.chosenWorkflow ?? "",
        item.verifiedContactName ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

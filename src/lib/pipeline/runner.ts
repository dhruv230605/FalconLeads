import { ZAMP_SELLER_PROFILE } from "@config/zamp";
import {
  appendRunEvent,
  getRunDetail,
  recordLlmUsage,
  replaceContactsForRun,
  replaceEvidenceForRun,
  replaceOpportunitiesForRun,
  replaceSourcesForRun,
  saveDraftVersion,
  updateRunState,
} from "@/lib/db/repository";
import { validateDraftClaimsInCode } from "@/lib/pipeline/claims";
import { evaluateOpportunities } from "@/lib/pipeline/eligibility";
import { buildVerifiedEvidenceItems, deduplicateSources } from "@/lib/pipeline/evidence";
import { LiveOpenAIProvider } from "@/lib/providers/live-openai";
import { ReplayFixtureProvider } from "@/lib/providers/replay-fixture";
import type { PipelineProvider, UsageTelemetry } from "@/lib/providers/types";
import type {
  CandidateOpportunityInput,
  PersistedContact,
  PersistedEvidenceItem,
  PipelineStage,
  RawEvidenceInput,
  RawSourceInput,
  ResearchTrack,
  VerifiedCompany,
  VerifiedContactInput,
} from "@/lib/types";

function persistUsageList(runId: string, usageList: UsageTelemetry[], dbPath?: string) {
  for (const u of usageList) {
    recordLlmUsage(
      {
        runId,
        stage: u.stage,
        model: u.model,
        callKind: u.callKind,
        inputTokens: u.inputTokens,
        outputTokens: u.outputTokens,
        durationMs: u.durationMs,
      },
      dbPath
    );
  }
}

export async function executeRun(
  runId: string,
  options?: { dbPath?: string; provider?: PipelineProvider }
) {
  const dbPath = options?.dbPath;
  const initialDetail = getRunDetail(runId, dbPath);
  if (!initialDetail) return;

  const { run } = initialDetail;
  const provider: PipelineProvider =
    options?.provider ??
    (run.executionMode === "live"
      ? new LiveOpenAIProvider()
      : new ReplayFixtureProvider());

  const startStage: PipelineStage = run.resumeFromStage ?? "verify_company";
  let activeStage: PipelineStage = startStage;

  try {
    // ---------------------------------------------------------
    // STAGE 1: VERIFY COMPANY
    // ---------------------------------------------------------
    let verifiedCompany: VerifiedCompany | null = run.verifiedCompany;

    if (startStage === "verify_company") {
      activeStage = "verify_company";
      updateRunState(runId, { currentStage: "verify_company", status: "running" }, dbPath);
      appendRunEvent({
        runId,
        stage: "verify_company",
        eventType: "stage_started",
        status: "running",
        message: `Verifying official domain for "${run.companyInput}"...`,
        dbPath,
      });

      const verifyRes = await provider.verifyCompany(
        run.companyInput,
        run.contactInput,
        run.fixtureKey
      );
      persistUsageList(runId, verifyRes.usage, dbPath);

      if (verifyRes.data.status === "needs_disambiguation") {
        updateRunState(
          runId,
          {
            status: "needs_disambiguation",
            currentStage: "verify_company",
            disambiguationCandidates: verifyRes.data.candidates,
            decisionSummary: verifyRes.data.reason,
          },
          dbPath
        );
        appendRunEvent({
          runId,
          stage: "verify_company",
          eventType: "needs_disambiguation",
          status: "needs_input",
          message: verifyRes.data.reason,
          metadata: { candidates: verifyRes.data.candidates },
          dbPath,
        });
        return;
      }

      if (verifyRes.data.status === "not_found" || !verifyRes.data.verifiedCompany) {
        updateRunState(
          runId,
          {
            status: "completed",
            outcome: "held_insufficient_evidence",
            currentStage: "verify_company",
            decisionSummary: verifyRes.data.reason,
            actionableNextStep:
              "Provide the company's official domain (e.g. on.energy) or run in Live Research mode with OPENAI_API_KEY.",
            completedAt: new Date().toISOString(),
          },
          dbPath
        );
        appendRunEvent({
          runId,
          stage: "verify_company",
          eventType: "company_not_found",
          status: "held",
          message: verifyRes.data.reason,
          dbPath,
        });
        return;
      }

      verifiedCompany = verifyRes.data.verifiedCompany;
      updateRunState(
        runId,
        {
          verifiedCompany,
          disambiguationCandidates: [],
        },
        dbPath
      );
      appendRunEvent({
        runId,
        stage: "verify_company",
        eventType: "company_verified",
        status: "completed",
        message: `Verified ${verifiedCompany.name} (${verifiedCompany.domain}).`,
        metadata: { verifiedCompany },
        dbPath,
      });
    }

    if (!verifiedCompany && startStage === "draft_and_check" && run.repResolution) {
      verifiedCompany = {
        name: run.companyInput,
        domain: run.companyInput.includes(".")
          ? run.companyInput.toLowerCase()
          : "unknown.local",
        officialUrl: run.companyInput.includes(".")
          ? `https://${run.companyInput}`
          : "https://localhost/rep-context",
        industry: "Rep-supplied target",
        summary: run.repResolution.note || `Exploratory outreach for ${run.companyInput}.`,
        verificationSourceUrl: "https://localhost/rep-context",
      };
      updateRunState(runId, { verifiedCompany }, dbPath);
    }

    if (!verifiedCompany) {
      throw new Error("Cannot continue pipeline without a verified company.");
    }

    // ---------------------------------------------------------
    // STAGE 2: PARALLEL RESEARCH TRACKS + DEDUP + VERIFICATION
    // ---------------------------------------------------------
    let evidenceItems: PersistedEvidenceItem[] = initialDetail.evidenceItems;

    if (startStage === "verify_company" || startStage === "research") {
      activeStage = "research";
      updateRunState(runId, { currentStage: "research", resumeFromStage: null }, dbPath);
      appendRunEvent({
        runId,
        stage: "research",
        eventType: "stage_started",
        status: "running",
        message: `Running 3 parallel research tracks for ${verifiedCompany.name} (${verifiedCompany.domain})...`,
        dbPath,
      });

      const tracks: ResearchTrack[] = ["workflow", "triggers", "existing_automation"];
      const trackLabels: Record<ResearchTrack, string> = {
        workflow: "How the work gets done",
        triggers: "What changed and who said it",
        existing_automation: "What's already automated",
      };

      const settled = await Promise.allSettled(
        tracks.map(async (track) => {
          appendRunEvent({
            runId,
            stage: "research",
            track,
            eventType: "track_started",
            status: "running",
            message: `Starting track: ${trackLabels[track]}`,
            dbPath,
          });

          const res = await provider.researchTrack({
            track,
            company: verifiedCompany!,
            contactInput: run.contactInput,
            fixtureKey: run.fixtureKey,
          });
          persistUsageList(runId, res.usage, dbPath);

          for (const src of res.data.sources) {
            appendRunEvent({
              runId,
              stage: "research",
              track,
              eventType: "source_discovered",
              status: src.accessStatus === "captured" ? "running" : "warning",
              message: `[${src.accessStatus.toUpperCase()}] ${src.title} (${src.publisher})`,
              metadata: { url: src.url, accessStatus: src.accessStatus },
              dbPath,
            });
          }

          if (res.data.partialFailureNote) {
            appendRunEvent({
              runId,
              stage: "research",
              track,
              eventType: "track_partial_failure",
              status: "warning",
              message: res.data.partialFailureNote,
              dbPath,
            });
          } else {
            appendRunEvent({
              runId,
              stage: "research",
              track,
              eventType: "track_completed",
              status: "completed",
              message: `Completed track "${trackLabels[track]}" (${res.data.sources.length} source(s)).`,
              dbPath,
            });
          }

          return res.data;
        })
      );

      const rawSources: RawSourceInput[] = [];
      const rawEvidence: RawEvidenceInput[] = [];
      let trackFailures = 0;

      settled.forEach((result, idx) => {
        const track = tracks[idx];
        if (result.status === "fulfilled") {
          rawSources.push(...result.value.sources);
          rawEvidence.push(...result.value.evidence);
        } else {
          trackFailures++;
          appendRunEvent({
            runId,
            stage: "research",
            track,
            eventType: "track_failed",
            status: "warning",
            message: `Track "${trackLabels[track]}" failed: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`,
            dbPath,
          });
        }
      });

      // Normalize source codes sequentially & preserve remapping for evidence
      const codeMap = new Map<string, string>();
      const normalizedSources: RawSourceInput[] = rawSources.map((src, i) => {
        const newCode = `SRC-${i + 1}`;
        codeMap.set(`${src.track}:${src.code}`, newCode);
        if (!codeMap.has(src.code)) codeMap.set(src.code, newCode);
        return { ...src, code: newCode };
      });

      // Sort official / captured sources first before deduplicating
      normalizedSources.sort((a, b) => {
        if (a.isOfficial !== b.isOfficial) return a.isOfficial ? -1 : 1;
        if ((a.accessStatus === "captured") !== (b.accessStatus === "captured")) {
          return a.accessStatus === "captured" ? -1 : 1;
        }
        return 0;
      });

      const dedupedSources = deduplicateSources(normalizedSources);
      const persistedSources = replaceSourcesForRun(runId, dedupedSources, dbPath);

      const normalizedEvidence: RawEvidenceInput[] = rawEvidence.map((ev, i) => ({
        ...ev,
        code: `EV-${i + 1}`,
        sourceCode: codeMap.get(`${ev.track}:${ev.sourceCode}`) ?? codeMap.get(ev.sourceCode) ?? ev.sourceCode,
      }));

      const verifiedEvidence = buildVerifiedEvidenceItems(normalizedEvidence, persistedSources);
      evidenceItems = replaceEvidenceForRun(runId, verifiedEvidence, dbPath);

      const dupCount = persistedSources.filter((s) => s.isDuplicate).length;
      const conflictCount = evidenceItems.filter((e) => e.unresolvedConflict).length;
      const supersededCount = evidenceItems.filter((e) => e.epistemicType === "superseded").length;

      appendRunEvent({
        runId,
        stage: "research",
        eventType: "stage_completed",
        status: trackFailures > 0 || conflictCount > 0 ? "warning" : "completed",
        message: `Research complete: ${persistedSources.length - dupCount} unique source(s) (${dupCount} duplicate removed), ${evidenceItems.length} evidence item(s), ${supersededCount} superseded, ${conflictCount} conflict(s).`,
        dbPath,
      });
    }

    // ---------------------------------------------------------
    // STAGE 3: COMPARE OPPORTUNITIES
    // ---------------------------------------------------------
    let candidates = initialDetail.opportunities.map((o) => ({
      rank: o.rank,
      title: o.title,
      businessFunction: o.businessFunction,
      currentWorkflow: o.currentWorkflow,
      proposedAutomatedStep: o.proposedAutomatedStep,
      humanControlsToPreserve: o.humanControlsToPreserve,
      zampCapabilityId: o.zampCapabilityId,
      zampEvidenceIds: o.zampEvidenceIds,
      workflowEvidenceCodes: o.workflowEvidenceCodes,
      timingEvidenceCodes: o.timingEvidenceCodes,
      timingTriggerSummary: o.timingTriggerSummary,
      inferencePortion: o.inferencePortion,
      existingAutomation: o.existingAutomation,
      suggestedContactHint: o.suggestedContactHint,
    }));

    if (
      startStage === "verify_company" ||
      startStage === "research" ||
      startStage === "compare_opportunities"
    ) {
      activeStage = "compare_opportunities";
      updateRunState(runId, { currentStage: "compare_opportunities" }, dbPath);
      appendRunEvent({
        runId,
        stage: "compare_opportunities",
        eventType: "stage_started",
        status: "running",
        message: "Evaluating candidate automation opportunities against Zamp's seller profile...",
        dbPath,
      });

      const oppRes = await provider.synthesizeOpportunities({
        company: verifiedCompany,
        evidenceItems,
        fixtureKey: run.fixtureKey,
      });
      persistUsageList(runId, oppRes.usage, dbPath);
      candidates = oppRes.data;

      const preContactEval = evaluateOpportunities({
        verifiedCompany,
        candidates,
        evidenceItems,
      });
      replaceOpportunitiesForRun(runId, preContactEval.evaluated, dbPath);

      appendRunEvent({
        runId,
        stage: "compare_opportunities",
        eventType: "stage_completed",
        status: preContactEval.selected?.eligible ? "completed" : "warning",
        message: preContactEval.selected
          ? `Ranked ${preContactEval.evaluated.length} opportunity candidate(s); leading play: "${preContactEval.selected.title}".`
          : "No candidate opportunity passed pre-contact evidence gates.",
        dbPath,
      });
    }

    // ---------------------------------------------------------
    // STAGE 4: VERIFY CONTACT
    // ---------------------------------------------------------
    const currentDetail = getRunDetail(runId, dbPath)!;
    const activeCompany = currentDetail.run.verifiedCompany ?? verifiedCompany;
    const topCandidate = candidates[0] ?? null;
    let persistedContacts: PersistedContact[] = initialDetail.contacts;

    if (startStage !== "draft_and_check") {
      activeStage = "verify_contact";
      updateRunState(runId, { currentStage: "verify_contact", resumeFromStage: null }, dbPath);

      if (topCandidate) {
        appendRunEvent({
          runId,
          stage: "verify_contact",
          eventType: "stage_started",
          status: "running",
          message: currentDetail.run.contactInput
            ? `Verifying employment and role fit for "${currentDetail.run.contactInput}"...`
            : `Identifying and verifying workflow owner or executive sponsor at ${activeCompany.name}...`,
          dbPath,
        });

        const contactRes = await provider.verifyContact({
          company: activeCompany,
          opportunity: topCandidate,
          requestedContact: currentDetail.run.contactInput,
          evidenceItems,
          fixtureKey: run.fixtureKey,
        });
        persistUsageList(runId, contactRes.usage, dbPath);
        persistedContacts = replaceContactsForRun(runId, contactRes.data, dbPath);
      }
    }

    // Re-run full deterministic eligibility rules now that contact verification is complete
    const finalEval = evaluateOpportunities({
      verifiedCompany: activeCompany,
      candidates,
      evidenceItems,
      contacts: persistedContacts,
      requestedContactInput: currentDetail.run.contactInput,
    });
    if (finalEval.evaluated.length > 0) {
      replaceOpportunitiesForRun(runId, finalEval.evaluated, dbPath);
    }

    const primaryContact =
      persistedContacts.find(
        (c) =>
          c.fitStatus === "fit" &&
          (c.roleType === "workflow_owner" || c.roleType === "executive_sponsor")
      ) ?? persistedContacts[0];

    if (startStage !== "draft_and_check") {
      appendRunEvent({
        runId,
        stage: "verify_contact",
        eventType: "stage_completed",
        status: finalEval.outcome === "held_contact_mismatch" ? "held" : "completed",
        message:
          finalEval.outcome === "held_contact_mismatch"
            ? finalEval.decisionSummary
            : primaryContact
              ? `Verified ${primaryContact.roleType === "workflow_owner" ? "Workflow Owner" : "Executive Sponsor"}: ${primaryContact.name} (${primaryContact.title}).`
              : "Contact verification complete.",
        dbPath,
      });
    }

    // ---------------------------------------------------------
    // STAGE 5: ELIGIBILITY GATE / DRAFT & CHECK
    // ---------------------------------------------------------
    activeStage = "draft_and_check";
    updateRunState(runId, { currentStage: "draft_and_check", resumeFromStage: null }, dbPath);

    const repRes = currentDetail.run.repResolution;

    if (!repRes && (finalEval.outcome !== "ready" || !finalEval.selected || !primaryContact)) {
      updateRunState(
        runId,
        {
          status: "completed",
          outcome: finalEval.outcome,
          currentStage: "draft_and_check",
          decisionSummary: finalEval.decisionSummary,
          whyWon: finalEval.whyWon,
          runnerUpSummary: finalEval.runnerUpSummary,
          actionableNextStep: finalEval.actionableNextStep,
          completedAt: new Date().toISOString(),
        },
        dbPath
      );
      appendRunEvent({
        runId,
        stage: "draft_and_check",
        eventType: "draft_held",
        status: "held",
        message: finalEval.decisionSummary,
        metadata: {
          outcome: finalEval.outcome,
          actionableNextStep: finalEval.actionableNextStep,
        },
        dbPath,
      });
      return;
    }

    let chosenOpportunity: CandidateOpportunityInput | undefined = finalEval.selected ?? undefined;
    if (repRes?.selectedOpportunityId) {
      const matched = initialDetail.opportunities.find(
        (o) => o.id === repRes.selectedOpportunityId
      );
      if (matched) chosenOpportunity = matched;
    }
    if (!chosenOpportunity) {
      const repEvidenceCodes = evidenceItems.some((e) => e.code === "EV-REP")
        ? ["EV-REP"]
        : [];
      chosenOpportunity = {
        rank: 1,
        title: repRes?.note
          ? "Rep-Targeted Workflow Automation"
          : "Back-Office Workflow Discovery",
        businessFunction: "Finance & Operations",
        currentWorkflow:
          repRes?.note ||
          `Recurring document verification, matching, and approval handoffs at ${activeCompany.name}.`,
        proposedAutomatedStep:
          repRes?.note ||
          "Validate intake documents, match records across tools, and prepare approval packets ahead of human sign-off.",
        humanControlsToPreserve: ["Final human approval and payment release checkpoints"],
        zampCapabilityId: "vendor-onboarding-verification-packets",
        zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-05", "ZAMP-SRC-06"],
        workflowEvidenceCodes: repEvidenceCodes,
        timingEvidenceCodes: repEvidenceCodes,
        timingTriggerSummary: repRes?.note
          ? `Rep-supplied context: ${repRes.note}`
          : "Exploratory outreach requested by sales rep.",
        inferencePortion:
          "Specific workflow volume and system bottlenecks are phrased as discovery questions.",
        existingAutomation: {
          status: "none_found",
          summary: "Proceeding with exploratory discovery per sales rep decision.",
          evidenceCodes: [],
          liveDate: null,
          deploymentStage: "none",
          remainingGapSummary: null,
          remainingGapEvidenceCodes: [],
        },
        suggestedContactHint:
          repRes?.contactOverride || currentDetail.run.contactInput || "Finance & Operations Lead",
      };
      if (initialDetail.opportunities.length === 0) {
        const repEvaluated = evaluateOpportunities({
          verifiedCompany: activeCompany,
          candidates: [chosenOpportunity],
          evidenceItems,
        });
        replaceOpportunitiesForRun(runId, repEvaluated.evaluated, dbPath);
      }
    }

    let chosenContact: VerifiedContactInput | undefined = repRes?.contactOverride
      ? {
          name: repRes.contactOverride,
          title: "Target Stakeholder",
          companyName: activeCompany.name,
          companyMatchesTarget: true,
          businessUnit: "Finance & Operations",
          roleType: "workflow_owner",
          fitStatus: "fit",
          fitExplanation: "Contact specified by sales rep resolution.",
          verificationEvidenceCodes: [],
          isRequestedContact: true,
          recommended: true,
        }
      : primaryContact ??
        persistedContacts.find((c) => c.isRequestedContact) ??
        undefined;
    if (!chosenContact) {
      const contactLabel =
        currentDetail.run.contactInput || "Finance & Operations Lead";
      chosenContact = {
        name: contactLabel,
        title: "Operations Stakeholder",
        companyName: activeCompany.name,
        companyMatchesTarget: true,
        businessUnit: "Finance & Operations",
        roleType: "workflow_owner",
        fitStatus: "fit",
        fitExplanation: "Contact designated by sales rep resolution to proceed to draft.",
        verificationEvidenceCodes: [],
        isRequestedContact: true,
        recommended: true,
      };
    }
    if (repRes?.contactOverride || persistedContacts.length === 0) {
      replaceContactsForRun(
        runId,
        [chosenContact, ...persistedContacts.filter((c) => !c.isRequestedContact)],
        dbPath
      );
    }

    if (repRes && finalEval.outcome !== "ready") {
      appendRunEvent({
        runId,
        stage: "draft_and_check",
        eventType: "rep_override_proceeding",
        status: "running",
        message: `Proceeding to draft via rep decision (${repRes.action.replace(/_/g, " ")}): "${chosenOpportunity.title}".`,
        dbPath,
      });
    }

    appendRunEvent({
      runId,
      stage: "draft_and_check",
      eventType: "stage_started",
      status: "running",
      message: `Drafting personalized outreach for ${chosenContact.name} (${chosenContact.title}) and running claim verification...`,
      dbPath,
    });

    let draftPayload = (
      await (async () => {
        const res = await provider.generateDraft({
          company: activeCompany,
          opportunity: chosenOpportunity!,
          contact: chosenContact!,
          evidenceItems,
          repResolution: repRes,
          fixtureKey: run.fixtureKey,
        });
        persistUsageList(runId, res.usage, dbPath);
        return res.data;
      })()
    );

    // Code validation + independent verification call (max 1 revision pass)
    let codeValidation = validateDraftClaimsInCode({
      draft: draftPayload,
      evidenceItems,
    });
    let verifyReport = await (async () => {
      const res = await provider.verifyDraftClaims({
        draft: draftPayload,
        citedTargetEvidence: evidenceItems,
        citedZampSources: ZAMP_SELLER_PROFILE.sources,
        company: activeCompany,
        opportunity: chosenOpportunity!,
        contact: chosenContact!,
        repResolution: repRes,
        fixtureKey: run.fixtureKey,
      });
      persistUsageList(runId, res.usage, dbPath);
      return res.data;
    })();

    if (!codeValidation.passed || !verifyReport.overallPassed) {
      const feedback = [
        ...codeValidation.failures,
        verifyReport.revisionGuidance || verifyReport.summary,
      ]
        .filter(Boolean)
        .join(" ");

      appendRunEvent({
        runId,
        stage: "draft_and_check",
        eventType: "draft_revision_triggered",
        status: "warning",
        message: `Initial draft failed claim check; revising once. Reason: ${feedback}`,
        dbPath,
      });

      const revRes = await provider.generateDraft({
        company: activeCompany,
        opportunity: chosenOpportunity!,
        contact: chosenContact!,
        evidenceItems,
        revisionFeedback: feedback,
        repResolution: repRes,
        fixtureKey: run.fixtureKey,
      });
      persistUsageList(runId, revRes.usage, dbPath);
      draftPayload = revRes.data;

      codeValidation = validateDraftClaimsInCode({
        draft: draftPayload,
        evidenceItems,
      });
      const reVerifyRes = await provider.verifyDraftClaims({
        draft: draftPayload,
        citedTargetEvidence: evidenceItems,
        citedZampSources: ZAMP_SELLER_PROFILE.sources,
        company: activeCompany,
        opportunity: chosenOpportunity!,
        contact: chosenContact!,
        repResolution: repRes,
        fixtureKey: run.fixtureKey,
      });
      persistUsageList(runId, reVerifyRes.usage, dbPath);
      verifyReport = reVerifyRes.data;
    }

    const mergedClaims = codeValidation.claims.map((claim, idx) => {
      const llmRes = verifyReport.claimResults[idx];
      return {
        ...claim,
        llmCheckPassed: llmRes ? llmRes.passed : verifyReport.overallPassed,
        llmCheckNote: llmRes ? llmRes.reason : verifyReport.summary,
      };
    });

    const allVerified = codeValidation.passed && verifyReport.overallPassed;

    saveDraftVersion(
      {
        runId,
        subject: draftPayload.subject,
        body: draftPayload.body,
        wordCount: codeValidation.wordCount,
        claims: mergedClaims,
        verificationStatus: allVerified ? "verified" : "needs_review",
        verificationSummary: allVerified
          ? verifyReport.summary
          : [...codeValidation.failures, verifyReport.summary].filter(Boolean).join(" "),
        editedByRep: false,
      },
      dbPath
    );

    updateRunState(
      runId,
      {
        status: "completed",
        outcome: "ready",
        currentStage: "draft_and_check",
        decisionSummary: repRes
          ? `Ready for review via rep decision (${repRes.action.replace(/_/g, " ")}): "${chosenOpportunity.title}".`
          : finalEval.decisionSummary,
        whyWon:
          finalEval.whyWon ??
          (repRes
            ? `Proceeded with "${chosenOpportunity.title}" via rep resolution (${repRes.action.replace(/_/g, " ")}).`
            : null),
        runnerUpSummary: finalEval.runnerUpSummary,
        actionableNextStep: null,
        completedAt: new Date().toISOString(),
      },
      dbPath
    );

    appendRunEvent({
      runId,
      stage: "draft_and_check",
      eventType: "stage_completed",
      status: allVerified ? "completed" : "warning",
      message: allVerified
        ? `Draft verified (${codeValidation.wordCount} words) and ready for human review.`
        : `Draft generated (${codeValidation.wordCount} words) with verification warnings for human review.`,
      dbPath,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateRunState(
      runId,
      {
        status: "failed",
        outcome: "failed",
        currentStage: activeStage,
        errorMessage: message,
        decisionSummary: `Run failed during ${activeStage}: ${message}`,
        actionableNextStep: message.includes("OPENAI_API_KEY")
          ? "Add a valid OPENAI_API_KEY to .env.local and restart, or run in Fixture Replay mode."
          : "Inspect the run event log and retry.",
        completedAt: new Date().toISOString(),
      },
      dbPath
    );
    appendRunEvent({
      runId,
      stage: activeStage,
      eventType: "provider_error",
      status: "failed",
      message,
      dbPath,
    });
  }
}

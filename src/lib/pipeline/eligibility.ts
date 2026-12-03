import { getCapabilityById, getZampSourceById } from "@config/zamp";
import type {
  CandidateOpportunityInput,
  EligibilityGateResult,
  EvaluatedOpportunity,
  PersistedContact,
  PersistedEvidenceItem,
  RunOutcome,
  VerifiedCompany,
} from "@/lib/types";

export interface EligibilityEvaluationResult {
  evaluated: Array<Omit<EvaluatedOpportunity, "id" | "runId" | "createdAt">>;
  selected: Omit<EvaluatedOpportunity, "id" | "runId" | "createdAt"> | null;
  runnerUp: Omit<EvaluatedOpportunity, "id" | "runId" | "createdAt"> | null;
  outcome: RunOutcome;
  decisionSummary: string;
  whyWon: string | null;
  runnerUpSummary: string | null;
  actionableNextStep: string | null;
}

export function evaluateOpportunities(params: {
  verifiedCompany: VerifiedCompany | null;
  candidates: CandidateOpportunityInput[];
  evidenceItems: Array<Pick<PersistedEvidenceItem, "code" | "epistemicType" | "quoteVerified" | "unresolvedConflict" | "topicKey" | "supportedFact">>;
  contacts?: Array<Pick<PersistedContact, "name" | "title" | "roleType" | "fitStatus" | "fitExplanation" | "companyMatchesTarget" | "isRequestedContact" | "recommended">>;
  requestedContactInput?: string | null;
}): EligibilityEvaluationResult {
  const evByCode = new Map(params.evidenceItems.map((e) => [e.code, e]));
  const contacts = params.contacts ?? [];
  const hasContactStageRun = contacts.length > 0 || Boolean(params.requestedContactInput);

  const requestedMismatch = contacts.find(
    (c) => c.isRequestedContact && c.fitStatus !== "fit"
  );
  const recommendedFitContact = contacts.find(
    (c) => c.fitStatus === "fit" && (c.roleType === "workflow_owner" || c.roleType === "executive_sponsor")
  );
  const hasAnyConflictInEvidence = params.evidenceItems.some((e) => e.unresolvedConflict);

  const evaluated: Array<Omit<EvaluatedOpportunity, "id" | "runId" | "createdAt">> =
    params.candidates.slice(0, 3).map((cand) => {
      const gates: EligibilityGateResult[] = [];

      // Gate 1: Company verified
      const companyGatePassed = Boolean(params.verifiedCompany?.domain);
      gates.push({
        gate: "company_verified",
        label: "Company verified",
        passed: companyGatePassed,
        detail: companyGatePassed
          ? `Verified official domain ${params.verifiedCompany!.domain}.`
          : "Official company domain has not been verified.",
      });

      // Gate 2: Recurring work evidenced with non-superseded, non-inaccessible fact
      const wfItems = cand.workflowEvidenceCodes
        .map((c) => evByCode.get(c))
        .filter((e): e is NonNullable<typeof e> => Boolean(e));
      const verifiedWorkflowFacts = wfItems.filter(
        (e) => e.epistemicType === "fact" && e.quoteVerified
      );
      const recurringGatePassed = verifiedWorkflowFacts.length > 0;
      gates.push({
        gate: "recurring_work_evidenced",
        label: "Recurring work evidenced",
        passed: recurringGatePassed,
        detail: recurringGatePassed
          ? `Grounded in ${verifiedWorkflowFacts.length} verified primary fact(s): ${verifiedWorkflowFacts.map((e) => e.code).join(", ")}.`
          : "No quote-verified primary fact establishes the recurring workflow (only snippets, hypotheses, or superseded/conflicted sources).",
      });

      // Gate 3: Supported Zamp capability
      const cap = getCapabilityById(cand.zampCapabilityId);
      const validZampSources = cand.zampEvidenceIds.filter((id) => Boolean(getZampSourceById(id)));
      const zampGatePassed = Boolean(cap) && validZampSources.length > 0;
      gates.push({
        gate: "zamp_capability_supported",
        label: "Zamp capability supported",
        passed: zampGatePassed,
        detail: zampGatePassed
          ? `Backed by ${cap!.name} (${validZampSources.join(", ")}).`
          : `Capability "${cand.zampCapabilityId}" lacks approved public Zamp source support.`,
      });

      // Gate 4: Existing automation overlap
      const ea = cand.existingAutomation;
      let existingAutoPassed = true;
      let existingAutoDetail = "No conflicting existing automation found for this step.";
      if (ea.status === "already_covered") {
        existingAutoPassed = false;
        existingAutoDetail = `Held: existing live automation covers this scope (${ea.summary}).`;
      } else if (ea.status === "partial_gap_evidenced") {
        const gapFacts = ea.remainingGapEvidenceCodes
          .map((c) => evByCode.get(c))
          .filter((e) => e && e.epistemicType === "fact" && e.quoteVerified);
        if (gapFacts.length === 0) {
          existingAutoPassed = false;
          existingAutoDetail =
            "Held: existing automation covers core steps and no verified primary fact proves a remaining unautomated gap.";
        } else {
          existingAutoDetail = `Narrower gap verified by ${gapFacts.map((g) => g!.code).join(", ")} despite partial automation.`;
        }
      } else if (ea.status === "uncertain_conflict") {
        existingAutoPassed = false;
        existingAutoDetail =
          "Held: credible sources disagree on whether this workflow is already automated in production.";
      }
      gates.push({
        gate: "no_existing_automation_overlap",
        label: "No existing automation overlap",
        passed: existingAutoPassed,
        detail: existingAutoDetail,
      });

      // Gate 5: Unresolved material conflict
      const referencedCodes = [
        ...cand.workflowEvidenceCodes,
        ...cand.timingEvidenceCodes,
        ...ea.evidenceCodes,
      ];
      const conflictingReferenced = referencedCodes
        .map((c) => evByCode.get(c))
        .filter((e) => e && e.unresolvedConflict);
      const conflictGatePassed =
        conflictingReferenced.length === 0 &&
        !(hasAnyConflictInEvidence && ea.status === "uncertain_conflict");

      gates.push({
        gate: "no_unresolved_material_conflict",
        label: "No unresolved material conflict",
        passed: conflictGatePassed,
        detail: conflictGatePassed
          ? "No unresolved contradiction affects the workflow or automation status."
          : `Unresolved material conflict across ${conflictingReferenced.map((c) => c!.code).join(", ") || "pitch-critical evidence"}.`,
      });

      // Gate 6: Buyer verified & fit (when contact verification ran)
      let buyerGatePassed = true;
      let buyerDetail = "Contact verification pending.";
      if (hasContactStageRun) {
        if (requestedMismatch) {
          buyerGatePassed = false;
          buyerDetail = `Requested contact (${requestedMismatch.name}) is ${requestedMismatch.roleType}: ${requestedMismatch.fitExplanation}`;
        } else if (!recommendedFitContact) {
          buyerGatePassed = false;
          buyerDetail = "No verified workflow owner or executive sponsor could be confirmed at the target company.";
        } else {
          buyerGatePassed = true;
          buyerDetail = `Verified ${recommendedFitContact.roleType === "workflow_owner" ? "Workflow Owner" : "Executive Sponsor"}: ${recommendedFitContact.name} (${recommendedFitContact.title}).`;
        }
      }
      gates.push({
        gate: "buyer_verified_and_fit",
        label: "Buyer verified & role fit",
        passed: buyerGatePassed,
        detail: buyerDetail,
      });

      const eligible = gates.every((g) => g.passed);

      // Transparent score calculation
      let score = 0;
      if (verifiedWorkflowFacts.length > 0) {
        score += Math.min(35, 25 + verifiedWorkflowFacts.length * 5);
      }
      const timingFacts = cand.timingEvidenceCodes
        .map((c) => evByCode.get(c))
        .filter((e) => e && e.epistemicType === "fact" && e.quoteVerified);
      score += timingFacts.length > 0 ? 20 : 8;
      if (zampGatePassed) score += 20;
      if (hasContactStageRun && recommendedFitContact && !requestedMismatch) {
        score += recommendedFitContact.roleType === "workflow_owner" ? 25 : 20;
      } else if (!hasContactStageRun) {
        score += 15;
      }
      if (!eligible) score = Math.min(score, 45);

      const holdReasons = gates.filter((g) => !g.passed).map((g) => g.detail);

      let actionableNextStep: string | null = null;
      if (!eligible) {
        if (!conflictGatePassed) {
          actionableNextStep =
            "Verify with an official primary source or recent stakeholder interview whether manual execution is still active before sending outreach.";
        } else if (!existingAutoPassed) {
          actionableNextStep =
            "Hold the broad pitch; gather primary evidence of a specific unautomated exception/handoff gap before targeting a narrower workflow.";
        } else if (!buyerGatePassed) {
          actionableNextStep = recommendedFitContact
            ? `Switch outreach target to verified ${recommendedFitContact.roleType === "executive_sponsor" ? "Executive Sponsor" : "Workflow Owner"} ${recommendedFitContact.name} (${recommendedFitContact.title}) and resume.`
            : "Identify and verify the current AP/Procurement workflow owner or Finance executive sponsor at the target company before drafting.";
        } else {
          actionableNextStep =
            "Capture a primary official source (job posting, SOP, or help doc) verifying the recurring manual workflow before drafting.";
        }
      }

      return {
        ...cand,
        eligible,
        score,
        isSelected: false,
        gates,
        decisionReason: eligible
          ? `Eligible (${score}/100): ${verifiedWorkflowFacts.length} verified workflow fact(s), clean Zamp capability fit (${cap?.name ?? cand.zampCapabilityId}), and no automation overlap.`
          : holdReasons.join(" "),
        runnerUpLostReason: null,
        holdReasons,
        actionableNextStep,
      };
    });

  // Sort eligible first, then by score descending
  evaluated.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    return b.score - a.score;
  });

  const selected = evaluated[0] ?? null;
  const runnerUp = evaluated[1] ?? null;

  if (selected) {
    selected.isSelected = true;
  }

  if (selected && runnerUp) {
    if (selected.eligible && !runnerUp.eligible) {
      runnerUp.runnerUpLostReason = `Lost to "${selected.title}": runner-up failed eligibility gate(s) — ${runnerUp.holdReasons.join(" ")}`;
    } else if (selected.eligible && runnerUp.eligible) {
      runnerUp.runnerUpLostReason = `Lost to "${selected.title}" (${selected.score} vs ${runnerUp.score}): winner had stronger direct workflow specificity, human-control alignment, and timing signal.`;
    } else {
      runnerUp.runnerUpLostReason = `Also held (${runnerUp.score}/100): ${runnerUp.holdReasons.join(" ")}`;
    }
  }

  // Determine overall run outcome
  let outcome: RunOutcome = "ready";
  if (!selected || !selected.eligible) {
    const failedGates = new Set(
      (selected?.gates ?? []).filter((g) => !g.passed).map((g) => g.gate)
    );
    if (failedGates.has("no_unresolved_material_conflict")) {
      outcome = "held_unresolved_conflict";
    } else if (failedGates.has("no_existing_automation_overlap")) {
      outcome = "held_existing_automation";
    } else if (failedGates.has("buyer_verified_and_fit")) {
      outcome = "held_contact_mismatch";
    } else {
      outcome = "held_insufficient_evidence";
    }
  }

  const whyWon =
    selected && selected.eligible
      ? `Selected "${selected.title}" (${selected.score}/100): backed by ${selected.workflowEvidenceCodes.join(", ")} and Zamp capability "${getCapabilityById(selected.zampCapabilityId)?.name ?? selected.zampCapabilityId}", while preserving ${selected.humanControlsToPreserve.join("; ")}.`
      : null;

  const runnerUpSummary = runnerUp?.runnerUpLostReason ?? null;

  const decisionSummary =
    outcome === "ready" && selected
      ? `Ready for human review: "${selected.title}" passed all 6 eligibility gates.`
      : selected
        ? `Draft held (${outcome.replace("held_", "").replace(/_/g, " ")}): ${selected.holdReasons.join(" ")}`
        : "Draft held: no candidate workflow opportunities were supported by evidence.";

  return {
    evaluated,
    selected,
    runnerUp,
    outcome,
    decisionSummary,
    whyWon,
    runnerUpSummary,
    actionableNextStep: selected?.eligible ? null : selected?.actionableNextStep ?? null,
  };
}

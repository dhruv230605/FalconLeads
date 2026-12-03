import { z } from "zod";

export type ExecutionMode = "live" | "replay";

export type RunStatus =
  | "queued"
  | "running"
  | "needs_disambiguation"
  | "resuming"
  | "completed"
  | "failed";

export type RunOutcome =
  | "ready"
  | "held_existing_automation"
  | "held_contact_mismatch"
  | "held_unresolved_conflict"
  | "held_insufficient_evidence"
  | "failed";

export type PipelineStage =
  | "verify_company"
  | "research"
  | "compare_opportunities"
  | "verify_contact"
  | "draft_and_check";

export type StageVisualStatus =
  | "pending"
  | "running"
  | "completed"
  | "warning"
  | "held"
  | "failed"
  | "needs_input";

export type ResearchTrack = "workflow" | "triggers" | "existing_automation";

export type SourceAccessStatus =
  | "captured"
  | "snippet_only"
  | "inaccessible"
  | "paywalled"
  | "blocked";

export type EpistemicType =
  | "fact"
  | "hypothesis"
  | "conflict"
  | "superseded"
  | "inaccessible";

export type ContactRoleType =
  | "workflow_owner"
  | "executive_sponsor"
  | "mismatched"
  | "unverified";

export interface CompanyCandidate {
  name: string;
  domain: string;
  description: string;
  officialUrl: string;
  confidenceNote: string;
}

export interface VerifiedCompany {
  name: string;
  domain: string;
  officialUrl: string;
  industry: string;
  summary: string;
  verificationSourceUrl: string;
}

export interface RawSourceInput {
  code: string;
  track: ResearchTrack;
  url: string;
  title: string;
  publisher: string;
  publishedDate: string | null;
  accessStatus: SourceAccessStatus;
  accessNote: string | null;
  capturedText: string | null;
  snippet: string | null;
  isOfficial: boolean;
}

export interface PersistedSource extends RawSourceInput {
  id: string;
  runId: string;
  canonicalUrl: string;
  isDuplicate: boolean;
  duplicateOfCode: string | null;
  createdAt: string;
}

export interface RawEvidenceInput {
  code: string;
  sourceCode: string;
  track: ResearchTrack;
  epistemicType: EpistemicType;
  excerpt: string;
  supportedFact: string;
  topicKey: string;
  polarity: "supports" | "contradicts" | "neutral";
  isPlanOrRoadmap: boolean;
  supersedesTopic: string | null;
  contradictsClaim: string | null;
  publishedDate: string | null;
  confidence: "high" | "medium" | "low";
  notes: string | null;
}

export interface PersistedEvidenceItem extends RawEvidenceInput {
  id: string;
  runId: string;
  sourceUrl: string;
  publisher: string;
  sourceTitle: string;
  accessStatus: SourceAccessStatus;
  quoteVerified: boolean;
  quoteMatchReason: string;
  supersededByCode: string | null;
  supersedingReason: string | null;
  conflictWithCodes: string[];
  unresolvedConflict: boolean;
  createdAt: string;
}

export interface CandidateOpportunityInput {
  rank: number;
  title: string;
  businessFunction: string;
  currentWorkflow: string;
  proposedAutomatedStep: string;
  humanControlsToPreserve: string[];
  zampCapabilityId: string;
  zampEvidenceIds: string[];
  workflowEvidenceCodes: string[];
  timingEvidenceCodes: string[];
  timingTriggerSummary: string;
  inferencePortion: string;
  existingAutomation: {
    status: "none_found" | "partial_gap_evidenced" | "already_covered" | "uncertain_conflict";
    summary: string;
    evidenceCodes: string[];
    liveDate: string | null;
    deploymentStage: "live_deployment" | "planned" | "none";
    remainingGapSummary: string | null;
    remainingGapEvidenceCodes: string[];
  };
  suggestedContactHint: string;
}

export interface EligibilityGateResult {
  gate:
    | "company_verified"
    | "recurring_work_evidenced"
    | "zamp_capability_supported"
    | "no_existing_automation_overlap"
    | "no_unresolved_material_conflict"
    | "buyer_verified_and_fit";
  label: string;
  passed: boolean;
  detail: string;
}

export interface EvaluatedOpportunity extends CandidateOpportunityInput {
  id: string;
  runId: string;
  eligible: boolean;
  score: number;
  isSelected: boolean;
  gates: EligibilityGateResult[];
  decisionReason: string;
  runnerUpLostReason: string | null;
  holdReasons: string[];
  actionableNextStep: string | null;
  createdAt: string;
}

export interface VerifiedContactInput {
  name: string;
  title: string;
  companyName: string;
  companyMatchesTarget: boolean;
  businessUnit: string;
  roleType: ContactRoleType;
  fitStatus: "fit" | "mismatch" | "unverified";
  fitExplanation: string;
  verificationEvidenceCodes: string[];
  isRequestedContact: boolean;
  recommended: boolean;
}

export interface PersistedContact extends VerifiedContactInput {
  id: string;
  runId: string;
  createdAt: string;
}

export interface DraftClaimSpan {
  id: string;
  sentenceText: string;
  claimTarget: "prospect" | "zamp" | "mixed";
  evidenceIds: string[];
  codeCheckPassed: boolean;
  codeCheckNote: string;
  llmCheckPassed: boolean | null;
  llmCheckNote: string | null;
  stale: boolean;
}

export interface GeneratedDraftPayload {
  subject: string;
  body: string;
  openingFactSummary: string;
  discoveryQuestion: string;
  proposedAutomationStep: string;
  preservedHumanApproval: string;
  cta: string;
  claims: Array<{
    sentenceText: string;
    claimTarget: "prospect" | "zamp" | "mixed";
    evidenceIds: string[];
  }>;
}

export interface ClaimVerificationReport {
  overallPassed: boolean;
  summary: string;
  revisionGuidance: string | null;
  claimResults: Array<{
    sentenceText: string;
    passed: boolean;
    reason: string;
  }>;
}

export interface PersistedDraft {
  id: string;
  runId: string;
  version: number;
  subject: string;
  body: string;
  wordCount: number;
  claims: DraftClaimSpan[];
  verificationStatus: "verified" | "failed" | "stale" | "needs_review";
  verificationSummary: string;
  editedByRep: boolean;
  repReviewed: boolean;
  repReviewedAt: string | null;
  createdAt: string;
}

export interface RepResolution {
  action: "narrow_scope" | "resolve_conflict" | "add_context" | "override_and_draft";
  selectedOpportunityId: string | null;
  preferredEvidenceCode: string | null;
  contactOverride: string | null;
  note: string;
  resolvedAt: string;
}

export interface RunRecord {
  id: string;
  idempotencyKey: string | null;
  companyInput: string;
  contactInput: string | null;
  executionMode: ExecutionMode;
  fixtureKey: string | null;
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
  repResolution: RepResolution | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface RunEventRecord {
  id: number;
  runId: string;
  stage: PipelineStage | "system";
  track: ResearchTrack | null;
  eventType: string;
  status: string;
  message: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface LlmUsageRecord {
  id: string;
  runId: string;
  stage: string;
  model: string;
  callKind: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  createdAt: string;
}

export interface StageStatusSummary {
  stage: PipelineStage;
  label: string;
  status: StageVisualStatus;
  detail: string;
}

export interface RunListItem {
  id: string;
  companyInput: string;
  verifiedCompanyName: string | null;
  verifiedDomain: string | null;
  contactInput: string | null;
  executionMode: ExecutionMode;
  status: RunStatus;
  outcome: RunOutcome | null;
  chosenWorkflow: string | null;
  verifiedContactName: string | null;
  verifiedContactTitle: string | null;
  verifiedContactRoleType: ContactRoleType | null;
  repReviewed: boolean;
  draftVerificationStatus: PersistedDraft["verificationStatus"] | null;
  createdAt: string;
  completedAt: string | null;
}

export const CreateRunInputSchema = z.object({
  companyInput: z.string().trim().min(1, "Company name or domain is required").max(160),
  contactInput: z.string().trim().max(160).optional().default(""),
  executionMode: z.enum(["live", "replay"]).default("replay"),
  fixtureKey: z.string().trim().max(80).optional().nullable(),
  idempotencyKey: z.string().trim().max(120).optional().nullable(),
});

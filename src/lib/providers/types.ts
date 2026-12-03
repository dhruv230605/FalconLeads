import type {
  CandidateOpportunityInput,
  ClaimVerificationReport,
  CompanyCandidate,
  GeneratedDraftPayload,
  PersistedEvidenceItem,
  RawEvidenceInput,
  RawSourceInput,
  RepResolution,
  ResearchTrack,
  VerifiedCompany,
  VerifiedContactInput,
} from "@/lib/types";
import type { ZampSource } from "@config/zamp";

export interface UsageTelemetry {
  stage: string;
  model: string;
  callKind: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
}

export interface ProviderResult<T> {
  data: T;
  usage: UsageTelemetry[];
}

export interface VerifyCompanyOutcome {
  status: "verified" | "needs_disambiguation" | "not_found";
  verifiedCompany: VerifiedCompany | null;
  candidates: CompanyCandidate[];
  reason: string;
}

export interface TrackResearchOutcome {
  track: ResearchTrack;
  sources: RawSourceInput[];
  evidence: RawEvidenceInput[];
  partialFailureNote: string | null;
}

export interface PipelineProvider {
  readonly mode: "live" | "replay";

  verifyCompany(
    companyInput: string,
    contactInput: string | null,
    fixtureKey?: string | null
  ): Promise<ProviderResult<VerifyCompanyOutcome>>;

  researchTrack(params: {
    track: ResearchTrack;
    company: VerifiedCompany;
    contactInput: string | null;
    fixtureKey?: string | null;
  }): Promise<ProviderResult<TrackResearchOutcome>>;

  synthesizeOpportunities(params: {
    company: VerifiedCompany;
    evidenceItems: PersistedEvidenceItem[];
    fixtureKey?: string | null;
  }): Promise<ProviderResult<CandidateOpportunityInput[]>>;

  verifyContact(params: {
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    requestedContact: string | null;
    evidenceItems: PersistedEvidenceItem[];
    fixtureKey?: string | null;
  }): Promise<ProviderResult<VerifiedContactInput[]>>;

  generateDraft(params: {
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    contact: VerifiedContactInput;
    evidenceItems: PersistedEvidenceItem[];
    revisionFeedback?: string | null;
    repResolution?: RepResolution | null;
    fixtureKey?: string | null;
  }): Promise<ProviderResult<GeneratedDraftPayload>>;

  verifyDraftClaims(params: {
    draft: Pick<GeneratedDraftPayload, "subject" | "body" | "claims">;
    citedTargetEvidence: PersistedEvidenceItem[];
    citedZampSources: ZampSource[];
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    contact: VerifiedContactInput;
    repResolution?: RepResolution | null;
    fixtureKey?: string | null;
  }): Promise<ProviderResult<ClaimVerificationReport>>;
}

import { resolveReplayFixture } from "@/fixtures";
import type { ReplayFixtureBundle } from "@/fixtures/on-energy";
import { validateDraftClaimsInCode } from "@/lib/pipeline/claims";
import type {
  PipelineProvider,
  ProviderResult,
  TrackResearchOutcome,
  VerifyCompanyOutcome,
} from "@/lib/providers/types";
import type {
  CandidateOpportunityInput,
  ClaimVerificationReport,
  GeneratedDraftPayload,
  PersistedEvidenceItem,
  RepResolution,
  ResearchTrack,
  VerifiedCompany,
  VerifiedContactInput,
} from "@/lib/types";
import type { ZampSource } from "@config/zamp";

function sleep(ms: number): Promise<void> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return Promise.resolve();
  }
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildFallbackExploratoryDraft(params: {
  company: VerifiedCompany;
  opportunity: CandidateOpportunityInput;
  contact: VerifiedContactInput;
  evidenceItems: PersistedEvidenceItem[];
  repResolution?: RepResolution | null;
}): GeneratedDraftPayload {
  const firstName =
    params.contact.name.includes("Lead") || params.contact.name.includes("(")
      ? "there"
      : params.contact.name.split(" ")[0] || "there";
  const hasRepEv = params.evidenceItems.some((e) => e.code === "EV-REP");
  const contextLine = params.repResolution?.note?.trim()
    ? params.repResolution.note.trim()
    : params.opportunity.proposedAutomatedStep;

  const subject = `${params.company.name}: automating ${params.opportunity.title.toLowerCase()}`;
  const sentence1 = hasRepEv
    ? `I’m reaching out regarding ${params.company.name}’s operations around ${contextLine}.`
    : `I’m reaching out to learn how your team at ${params.company.name} handles recurring back-office approvals and exception checks.`;
  const sentence2 =
    "Are manual document checks, cross-system matching, or approval packet follow-ups creating recurring bottlenecks for your finance or ops team?";
  const sentence3 =
    "Zamp deploys AI employees for finance, procurement, and operations that validate documents, match records, and prepare audit-ready approval packets while keeping final human sign-off in place.";
  const sentence4 = "Open to a brief 15-minute intro next week?";

  return {
    subject,
    body: [`Hi ${firstName},`, "", sentence1, "", sentence2, "", sentence3, "", sentence4].join(
      "\n"
    ),
    openingFactSummary: hasRepEv
      ? `Grounded in rep-supplied context (${contextLine}).`
      : `Exploratory outreach after rep chose to skip evidence gate.`,
    discoveryQuestion:
      "Asks whether manual doc checks, matching, or packet follow-ups create bottlenecks.",
    proposedAutomationStep: params.opportunity.proposedAutomatedStep,
    preservedHumanApproval:
      params.opportunity.humanControlsToPreserve.join("; ") ||
      "Preserves human approval checkpoints.",
    cta: "Brief 15-minute intro next week.",
    claims: [
      ...(hasRepEv
        ? [
            {
              sentenceText: sentence1,
              claimTarget: "prospect" as const,
              evidenceIds: ["EV-REP"],
            },
          ]
        : []),
      {
        sentenceText: sentence3,
        claimTarget: "zamp" as const,
        evidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-05", "ZAMP-SRC-06"],
      },
    ],
  };
}

export class ReplayFixtureProvider implements PipelineProvider {
  readonly mode = "replay" as const;

  private getBundleOrThrow(
    companyInputOrDomain: string,
    fixtureKey?: string | null
  ): ReplayFixtureBundle {
    const bundle = resolveReplayFixture(companyInputOrDomain, fixtureKey);
    if (!bundle) {
      throw new Error(
        `No dated replay fixture matched "${companyInputOrDomain}". Switch to Research mode with OPENAI_API_KEY configured in .env.local to research any live company.`
      );
    }
    return bundle;
  }

  async verifyCompany(
    companyInput: string,
    _contactInput: string | null,
    fixtureKey?: string | null
  ): Promise<ProviderResult<VerifyCompanyOutcome>> {
    await sleep(250);
    const bundle = resolveReplayFixture(companyInput, fixtureKey);
    if (!bundle) {
      return {
        data: {
          status: "not_found",
          verifiedCompany: null,
          candidates: [],
          reason: `No replay snapshot found for "${companyInput}". Add context below to draft anyway, or switch to Research mode for live companies.`,
        },
        usage: [],
      };
    }

    const normalized = companyInput.trim().toLowerCase();
    if (
      bundle.disambiguationCandidates &&
      bundle.disambiguationCandidates.length > 1 &&
      !normalized.includes(".")
    ) {
      return {
        data: {
          status: "needs_disambiguation",
          verifiedCompany: null,
          candidates: bundle.disambiguationCandidates,
          reason: `Multiple companies match "${companyInput}". Select the intended official domain to continue.`,
        },
        usage: [],
      };
    }

    return {
      data: {
        status: "verified",
        verifiedCompany: bundle.verifiedCompany,
        candidates: [],
        reason: `Verified ${bundle.verifiedCompany.name} (${bundle.verifiedCompany.domain}) from dated snapshot (${bundle.snapshotDate}).`,
      },
      usage: [],
    };
  }

  async researchTrack(params: {
    track: ResearchTrack;
    company: VerifiedCompany;
    contactInput: string | null;
    fixtureKey?: string | null;
  }): Promise<ProviderResult<TrackResearchOutcome>> {
    const delayByTrack: Record<ResearchTrack, number> = {
      workflow: 300,
      triggers: 450,
      existing_automation: 380,
    };
    await sleep(delayByTrack[params.track]);

    const bundle = this.getBundleOrThrow(
      params.company.domain || params.company.name,
      params.fixtureKey
    );
    const sources = bundle.sources.filter((s) => s.track === params.track);
    const evidence = bundle.evidence.filter((e) => e.track === params.track);
    const blockedSources = sources.filter((s) => s.accessStatus !== "captured");

    return {
      data: {
        track: params.track,
        sources,
        evidence,
        partialFailureNote:
          blockedSources.length > 0
            ? `${blockedSources.length} source(s) could not be captured (${blockedSources.map((b) => b.publisher).join(", ")}) and remain snippet-only leads.`
            : null,
      },
      usage: [],
    };
  }

  async synthesizeOpportunities(params: {
    company: VerifiedCompany;
    evidenceItems: PersistedEvidenceItem[];
    fixtureKey?: string | null;
  }): Promise<ProviderResult<CandidateOpportunityInput[]>> {
    await sleep(250);
    const bundle = this.getBundleOrThrow(
      params.company.domain || params.company.name,
      params.fixtureKey
    );
    return {
      data: bundle.opportunities,
      usage: [],
    };
  }

  async verifyContact(params: {
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    requestedContact: string | null;
    evidenceItems: PersistedEvidenceItem[];
    fixtureKey?: string | null;
  }): Promise<ProviderResult<VerifiedContactInput[]>> {
    await sleep(250);
    const bundle = this.getBundleOrThrow(
      params.company.domain || params.company.name,
      params.fixtureKey
    );
    return {
      data: bundle.resolveContacts(params.requestedContact, params.company.domain),
      usage: [],
    };
  }

  async generateDraft(params: {
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    contact: VerifiedContactInput;
    evidenceItems: PersistedEvidenceItem[];
    revisionFeedback?: string | null;
    repResolution?: RepResolution | null;
    fixtureKey?: string | null;
  }): Promise<ProviderResult<GeneratedDraftPayload>> {
    await sleep(250);
    const bundle = resolveReplayFixture(
      params.company.domain || params.company.name,
      params.fixtureKey
    );
    if (!bundle) {
      return {
        data: buildFallbackExploratoryDraft(params),
        usage: [],
      };
    }

    return {
      data: bundle.draftForContact(
        params.contact,
        params.opportunity,
        params.repResolution,
        params.evidenceItems
      ),
      usage: [],
    };
  }

  async verifyDraftClaims(params: {
    draft: Pick<GeneratedDraftPayload, "subject" | "body" | "claims">;
    citedTargetEvidence: PersistedEvidenceItem[];
    citedZampSources: ZampSource[];
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    contact: VerifiedContactInput;
    repResolution?: RepResolution | null;
    fixtureKey?: string | null;
  }): Promise<ProviderResult<ClaimVerificationReport>> {
    await sleep(200);
    const codeCheck = validateDraftClaimsInCode({
      draft: params.draft,
      evidenceItems: params.citedTargetEvidence,
    });

    const bodyLower = params.draft.body.toLowerCase();
    const issues: string[] = [...codeCheck.failures];

    // Enforce human-approval preservation on ON.energy if edited away
    if (
      params.company.domain === "on.energy" &&
      !bodyLower.includes("bank") &&
      !bodyLower.includes("treasury")
    ) {
      issues.push(
        "Draft no longer mentions preserving Treasury's independent bank verification checkpoint."
      );
    }

    const claimResults = codeCheck.claims.map((c) => ({
      sentenceText: c.sentenceText,
      passed: c.codeCheckPassed && !c.stale,
      reason: c.codeCheckPassed
        ? "Supported by verified primary evidence and Zamp public sources."
        : c.codeCheckNote,
    }));

    const overallPassed = issues.length === 0 && claimResults.every((r) => r.passed);
    return {
      data: {
        overallPassed,
        summary: overallPassed
          ? "All prospect claims and Zamp capability/case-study claims verified against captured excerpts."
          : issues.join(" "),
        revisionGuidance: overallPassed ? null : issues.join(" "),
        claimResults,
      },
      usage: [],
    };
  }
}

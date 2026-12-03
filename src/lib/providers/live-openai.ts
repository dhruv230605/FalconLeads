import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { formatZampProfileForPrompt } from "@config/zamp";
import { getServerEnv } from "@/lib/env";
import type {
  PipelineProvider,
  ProviderResult,
  TrackResearchOutcome,
  UsageTelemetry,
  VerifyCompanyOutcome,
} from "@/lib/providers/types";
import { fetchPageContent } from "@/lib/research/fetcher";
import type {
  CandidateOpportunityInput,
  ClaimVerificationReport,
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

// Strict Structured Output Zod schemas (no .optional(), always .nullable() for OpenAI strict mode)
const CompanyVerifySchema = z.object({
  status: z.enum(["verified", "needs_disambiguation", "not_found"]),
  verifiedCompany: z
    .object({
      name: z.string(),
      domain: z.string(),
      officialUrl: z.string(),
      industry: z.string(),
      summary: z.string(),
      verificationSourceUrl: z.string(),
    })
    .nullable(),
  candidates: z.array(
    z.object({
      name: z.string(),
      domain: z.string(),
      description: z.string(),
      officialUrl: z.string(),
      confidenceNote: z.string(),
    })
  ),
  reason: z.string(),
});

const DiscoveredSourcesSchema = z.object({
  discovered: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      publisher: z.string(),
      publishedDate: z.string().nullable(),
      snippet: z.string(),
      isOfficial: z.boolean(),
      relevanceReason: z.string(),
    })
  ),
});

const ExtractedEvidenceSchema = z.object({
  items: z.array(
    z.object({
      sourceCode: z.string(),
      epistemicType: z.enum(["fact", "hypothesis"]),
      excerpt: z.string(),
      supportedFact: z.string(),
      topicKey: z.string(),
      polarity: z.enum(["supports", "contradicts", "neutral"]),
      isPlanOrRoadmap: z.boolean(),
      supersedesTopic: z.string().nullable(),
      contradictsClaim: z.string().nullable(),
      publishedDate: z.string().nullable(),
      confidence: z.enum(["high", "medium", "low"]),
      notes: z.string().nullable(),
    })
  ),
});

const OpportunitiesSynthesisSchema = z.object({
  opportunities: z.array(
    z.object({
      rank: z.number(),
      title: z.string(),
      businessFunction: z.string(),
      currentWorkflow: z.string(),
      proposedAutomatedStep: z.string(),
      humanControlsToPreserve: z.array(z.string()),
      zampCapabilityId: z.string(),
      zampEvidenceIds: z.array(z.string()),
      workflowEvidenceCodes: z.array(z.string()),
      timingEvidenceCodes: z.array(z.string()),
      timingTriggerSummary: z.string(),
      inferencePortion: z.string(),
      existingAutomation: z.object({
        status: z.enum([
          "none_found",
          "partial_gap_evidenced",
          "already_covered",
          "uncertain_conflict",
        ]),
        summary: z.string(),
        evidenceCodes: z.array(z.string()),
        liveDate: z.string().nullable(),
        deploymentStage: z.enum(["live_deployment", "planned", "none"]),
        remainingGapSummary: z.string().nullable(),
        remainingGapEvidenceCodes: z.array(z.string()),
      }),
      suggestedContactHint: z.string(),
    })
  ),
});

const ContactVerifySchema = z.object({
  contacts: z.array(
    z.object({
      name: z.string(),
      title: z.string(),
      companyName: z.string(),
      companyMatchesTarget: z.boolean(),
      businessUnit: z.string(),
      roleType: z.enum([
        "workflow_owner",
        "executive_sponsor",
        "mismatched",
        "unverified",
      ]),
      fitStatus: z.enum(["fit", "mismatch", "unverified"]),
      fitExplanation: z.string(),
      verificationEvidenceCodes: z.array(z.string()),
      isRequestedContact: z.boolean(),
      recommended: z.boolean(),
    })
  ),
});

const DraftGenerationSchema = z.object({
  subject: z.string(),
  body: z.string(),
  openingFactSummary: z.string(),
  discoveryQuestion: z.string(),
  proposedAutomationStep: z.string(),
  preservedHumanApproval: z.string(),
  cta: z.string(),
  claims: z.array(
    z.object({
      sentenceText: z.string(),
      claimTarget: z.enum(["prospect", "zamp", "mixed"]),
      evidenceIds: z.array(z.string()),
    })
  ),
});

const ClaimVerificationSchema = z.object({
  overallPassed: z.boolean(),
  summary: z.string(),
  revisionGuidance: z.string().nullable(),
  claimResults: z.array(
    z.object({
      sentenceText: z.string(),
      passed: z.boolean(),
      reason: z.string(),
    })
  ),
});

const verifiedModelsCache = new Set<string>();
const MAX_PAGES_PER_TRACK = 2;
const MAX_CHARS_PER_PAGE_FOR_EXTRACTION = 4000;

interface UrlCitation {
  url: string;
  title: string;
}

function extractCitationsFromResponseOutput(output: unknown[]): UrlCitation[] {
  const seen = new Set<string>();
  const citations: UrlCitation[] = [];
  for (const item of output) {
    if (!item || typeof item !== "object") continue;
    const msg = item as { type?: string; content?: unknown[] };
    if (msg.type !== "message" || !Array.isArray(msg.content)) continue;
    for (const part of msg.content) {
      if (!part || typeof part !== "object") continue;
      const p = part as { type?: string; annotations?: unknown[] };
      if (!Array.isArray(p.annotations)) continue;
      for (const ann of p.annotations) {
        if (!ann || typeof ann !== "object") continue;
        const a = ann as { type?: string; url?: string; title?: string };
        if (a.type === "url_citation" && a.url && !seen.has(a.url)) {
          seen.add(a.url);
          citations.push({ url: a.url, title: a.title || a.url });
        }
      }
    }
  }
  return citations;
}

export class LiveOpenAIProvider implements PipelineProvider {
  readonly mode = "live" as const;

  private getClientAndEnv() {
    const env = getServerEnv();
    if (!env.openaiApiKey) {
      throw new Error(
        "OPENAI_API_KEY is missing in .env.local. Add a valid key on the server to run Live Research, or switch to Fixture Replay mode."
      );
    }
    const client = new OpenAI({ apiKey: env.openaiApiKey });
    return { client, env };
  }

  private async ensureModelAvailable(client: OpenAI, modelId: string): Promise<void> {
    if (verifiedModelsCache.has(modelId)) return;
    try {
      await client.models.retrieve(modelId);
      verifiedModelsCache.add(modelId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Configured OpenAI model "${modelId}" is not available to this API project or authentication failed: ${msg}`
      );
    }
  }

  private async parseWithTruncationRetry<
    Params extends Parameters<OpenAI["responses"]["parse"]>[0]
  >(
    client: OpenAI,
    buildParams: (maxTokens: number, retryBrevityNote: string | null) => Params,
    initialMaxTokens: number
  ) {
    const isTruncationError = (err: unknown): boolean => {
      const msg = err instanceof Error ? err.message : String(err);
      return (
        err instanceof SyntaxError ||
        msg.includes("Unterminated") ||
        msg.includes("Unexpected end of JSON") ||
        msg.includes("max_output_tokens")
      );
    };

    try {
      const resp = await client.responses.parse(buildParams(initialMaxTokens, null));
      if (
        !resp.output_parsed &&
        resp.status === "incomplete" &&
        resp.incomplete_details?.reason === "max_output_tokens"
      ) {
        throw new Error("Response incomplete due to max_output_tokens");
      }
      return resp;
    } catch (err) {
      if (!isTruncationError(err)) {
        throw err;
      }
      const expandedMax = Math.max(initialMaxTokens * 2, 4000);
      return client.responses.parse(
        buildParams(
          expandedMax,
          "Keep every field concise (1-2 sentences max) so the JSON completes cleanly within the token budget."
        )
      );
    }
  }

  async verifyCompany(
    companyInput: string,
    contactInput: string | null
  ): Promise<ProviderResult<VerifyCompanyOutcome>> {
    const { client, env } = this.getClientAndEnv();
    const model = env.models.search;
    await this.ensureModelAvailable(client, model);

    const start = Date.now();
    const response = await this.parseWithTruncationRetry(
      client,
      (maxTokens, brevityNote) => ({
        model,
        tools: [{ type: "web_search_preview", search_context_size: "low" }],
        max_output_tokens: maxTokens,
        input: [
          {
            role: "developer",
            content:
              "You resolve a B2B company input (name or domain) to an official company website and domain using web search. If two distinct active companies plausibly match an ambiguous short name (e.g. Mercury), return status='needs_disambiguation' with up to 3 candidates and their domains. Do not fabricate URLs." +
              (brevityNote ? ` ${brevityNote}` : ""),
          },
          {
            role: "user",
            content: `Resolve target company input: "${companyInput}". Optional contact context: "${contactInput ?? "none"}".`,
          },
        ],
        text: {
          format: zodTextFormat(CompanyVerifySchema, "verify_company"),
        },
      }),
      1600
    );

    const parsed = response.output_parsed;
    if (!parsed) {
      throw new Error("OpenAI returned an empty/refused response during company verification.");
    }

    return {
      data: parsed,
      usage: [
        {
          stage: "verify_company",
          model,
          callKind: "web_search+parse",
          inputTokens: response.usage?.input_tokens ?? 0,
          outputTokens: response.usage?.output_tokens ?? 0,
          durationMs: Date.now() - start,
        },
      ],
    };
  }

  async researchTrack(params: {
    track: ResearchTrack;
    company: VerifiedCompany;
    contactInput: string | null;
  }): Promise<ProviderResult<TrackResearchOutcome>> {
    const { client, env } = this.getClientAndEnv();
    const searchModel = env.models.search;
    const extractionModel = env.models.extraction;
    await this.ensureModelAvailable(client, searchModel);
    if (extractionModel !== searchModel) {
      await this.ensureModelAvailable(client, extractionModel);
    }

    const trackGuidance: Record<ResearchTrack, string> = {
      workflow:
        "Search careers pages, Greenhouse/Lever job postings, help centers, supplier portals, and SOPs for recurring back-office workflows (reviewing documents, reconciling records, chasing approvals, entering data across tools, escalating exceptions).",
      triggers:
        "Search company announcements, leadership/team pages, filings, trade press, interviews/podcasts, and publicly discoverable LinkedIn/X posts for timing triggers and named finance/ops executives or workflow owners.",
      existing_automation:
        "Search engineering blogs, AI vendor case studies, and partner announcements to verify whether the company already automated part or all of the workflow, noting exact scope, live vs planned status, and dates.",
    };

    const usage: UsageTelemetry[] = [];
    const searchStart = Date.now();
    const searchResp = await this.parseWithTruncationRetry(
      client,
      (maxTokens, brevityNote) => ({
        model: searchModel,
        tools: [{ type: "web_search_preview", search_context_size: "low" }],
        max_output_tokens: maxTokens,
        input: [
          {
            role: "developer",
            content:
              `You are discovering primary web sources for Zamp AI sales research. ${trackGuidance[params.track]} Return up to ${MAX_PAGES_PER_TRACK} strongest distinct URLs with publisher, date (YYYY-MM-DD or null), short snippet, and whether it is an official company/ATS source.` +
              (brevityNote ? ` ${brevityNote}` : ""),
          },
          {
            role: "user",
            content: `Company: ${params.company.name} (domain: ${params.company.domain}, url: ${params.company.officialUrl}). Optional prospect: ${params.contactInput ?? "none"}. Track: ${params.track}.`,
          },
        ],
        text: {
          format: zodTextFormat(DiscoveredSourcesSchema, `discover_${params.track}`),
        },
      }),
      2000
    );

    usage.push({
      stage: `research:${params.track}`,
      model: searchModel,
      callKind: "web_search_discovery",
      inputTokens: searchResp.usage?.input_tokens ?? 0,
      outputTokens: searchResp.usage?.output_tokens ?? 0,
      durationMs: Date.now() - searchStart,
    });

    const citations = extractCitationsFromResponseOutput(searchResp.output as unknown[]);
    const discoveredList = searchResp.output_parsed?.discovered ?? [];

    // Merge discovered URLs with URL citations returned directly by OpenAI web_search
    const mergedCandidates = [...discoveredList];
    for (const cit of citations) {
      if (!mergedCandidates.some((d) => d.url === cit.url)) {
        mergedCandidates.push({
          url: cit.url,
          title: cit.title,
          publisher: new URL(cit.url).hostname,
          publishedDate: null,
          snippet: cit.title,
          isOfficial: cit.url.includes(params.company.domain),
          relevanceReason: "Returned in OpenAI web_search url_citation metadata.",
        });
      }
    }

    const capped = mergedCandidates.slice(0, MAX_PAGES_PER_TRACK);
    const sources: RawSourceInput[] = [];
    const evidence: RawEvidenceInput[] = [];
    const blockedNotes: string[] = [];
    const capturedPagesForBatch: Array<{
      sourceCode: string;
      title: string;
      publishedDate: string | null;
      text: string;
    }> = [];

    let evIdx = 1;
    for (let i = 0; i < capped.length; i++) {
      const cand = capped[i];
      const sourceCode = `SRC-${i + 1}`;
      const fetched = await fetchPageContent(cand.url);

      sources.push({
        code: sourceCode,
        track: params.track,
        url: fetched.finalUrl || cand.url,
        title: fetched.title || cand.title,
        publisher: cand.publisher,
        publishedDate: cand.publishedDate,
        accessStatus: fetched.accessStatus,
        accessNote: fetched.accessNote,
        capturedText: fetched.capturedText,
        snippet: cand.snippet,
        isOfficial: cand.isOfficial,
      });

      if (fetched.accessStatus !== "captured" || !fetched.capturedText) {
        blockedNotes.push(`${cand.publisher} (${fetched.accessStatus})`);
        evidence.push({
          code: `EV-${evIdx++}`,
          sourceCode,
          track: params.track,
          epistemicType: "inaccessible",
          excerpt: cand.snippet || cand.title,
          supportedFact: `Snippet lead only (page inaccessible): ${cand.snippet || cand.title}`,
          topicKey: `${params.track}_inaccessible_${i + 1}`,
          polarity: "neutral",
          isPlanOrRoadmap: false,
          supersedesTopic: null,
          contradictsClaim: null,
          publishedDate: cand.publishedDate,
          confidence: "low",
          notes: fetched.accessNote,
        });
        continue;
      }

      capturedPagesForBatch.push({
        sourceCode,
        title: fetched.title || cand.title,
        publishedDate: cand.publishedDate,
        text: fetched.capturedText.slice(0, MAX_CHARS_PER_PAGE_FOR_EXTRACTION),
      });
    }

    if (capturedPagesForBatch.length > 0) {
      // Single batched extraction call per track using extractionModel (default gpt-6-luna)
      const extStart = Date.now();
      const combinedPagesText = capturedPagesForBatch
        .map(
          (p) =>
            `=== SOURCE ${p.sourceCode} | Title: ${p.title} | Date: ${p.publishedDate ?? "unknown"} ===\n${p.text}`
        )
        .join("\n\n");

      const extResp = await this.parseWithTruncationRetry(
        client,
        (maxTokens, brevityNote) => ({
          model: extractionModel,
          max_output_tokens: maxTokens,
          input: [
            {
              role: "developer",
              content:
                "Extract 1 to 2 concise, high-signal observations per captured source ONLY. Set sourceCode to the exact SOURCE ID (e.g. SRC-1). Every 'excerpt' MUST be copied verbatim from that source's text so quote verification succeeds. Assign a stable lowercase snake_case topicKey so overlapping or conflicting statements can be compared." +
                (brevityNote ? ` ${brevityNote}` : ""),
            },
            {
              role: "user",
              content: `Target company: ${params.company.name} (${params.company.domain})\nTrack: ${params.track}\n\n${combinedPagesText}`,
            },
          ],
          text: {
            format: zodTextFormat(ExtractedEvidenceSchema, `extract_${params.track}_batch`),
          },
        }),
        2000
      );

      usage.push({
        stage: `research:${params.track}`,
        model: extractionModel,
        callKind: "batched_page_extraction",
        inputTokens: extResp.usage?.input_tokens ?? 0,
        outputTokens: extResp.usage?.output_tokens ?? 0,
        durationMs: Date.now() - extStart,
      });

      const validCodes = new Set(capturedPagesForBatch.map((p) => p.sourceCode));
      for (const item of extResp.output_parsed?.items ?? []) {
        const mappedSource = validCodes.has(item.sourceCode)
          ? item.sourceCode
          : capturedPagesForBatch[0].sourceCode;
        evidence.push({
          code: `EV-${evIdx++}`,
          sourceCode: mappedSource,
          track: params.track,
          epistemicType: item.epistemicType,
          excerpt: item.excerpt,
          supportedFact: item.supportedFact,
          topicKey: item.topicKey,
          polarity: item.polarity,
          isPlanOrRoadmap: item.isPlanOrRoadmap,
          supersedesTopic: item.supersedesTopic,
          contradictsClaim: item.contradictsClaim,
          publishedDate: item.publishedDate,
          confidence: item.confidence,
          notes: item.notes,
        });
      }
    }

    return {
      data: {
        track: params.track,
        sources,
        evidence,
        partialFailureNote:
          blockedNotes.length > 0
            ? `Inaccessible source(s) marked snippet-only: ${blockedNotes.join(", ")}.`
            : null,
      },
      usage,
    };
  }

  async synthesizeOpportunities(params: {
    company: VerifiedCompany;
    evidenceItems: PersistedEvidenceItem[];
  }): Promise<ProviderResult<CandidateOpportunityInput[]>> {
    const { client, env } = this.getClientAndEnv();
    const model = env.models.synthesis;
    await this.ensureModelAvailable(client, model);

    const evidenceText = params.evidenceItems
      .map(
        (e) =>
          `[${e.code} | ${e.epistemicType} | quoteVerified=${e.quoteVerified} | date=${e.publishedDate ?? "n/a"} | topic=${e.topicKey}] ${e.supportedFact} | Excerpt: "${e.excerpt}"`
      )
      .join("\n");

    const start = Date.now();
    const resp = await this.parseWithTruncationRetry(
      client,
      (maxTokens, brevityNote) => ({
        model,
        max_output_tokens: maxTokens,
        input: [
          {
            role: "developer",
            content:
              `Synthesize up to 3 plausible Zamp AI outreach opportunities grounded strictly in the provided target evidence and Zamp Seller Profile. Keep product capabilities distinct from case study outcomes. Preserve critical human approvals (such as independent bank verification). Use exact EV-* and ZAMP-SRC-* codes.${brevityNote ? ` ${brevityNote}` : ""}\n\n${formatZampProfileForPrompt()}`,
          },
          {
            role: "user",
            content: `Company: ${params.company.name} (${params.company.domain})\n\nVERIFIED & TAGGED EVIDENCE:\n${evidenceText}`,
          },
        ],
        text: {
          format: zodTextFormat(OpportunitiesSynthesisSchema, "synthesize_opportunities"),
        },
      }),
      2400
    );

    return {
      data: resp.output_parsed?.opportunities ?? [],
      usage: [
        {
          stage: "compare_opportunities",
          model,
          callKind: "opportunity_synthesis",
          inputTokens: resp.usage?.input_tokens ?? 0,
          outputTokens: resp.usage?.output_tokens ?? 0,
          durationMs: Date.now() - start,
        },
      ],
    };
  }

  async verifyContact(params: {
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    requestedContact: string | null;
    evidenceItems: PersistedEvidenceItem[];
  }): Promise<ProviderResult<VerifiedContactInput[]>> {
    const { client, env } = this.getClientAndEnv();
    const model = env.models.search;
    await this.ensureModelAvailable(client, model);

    const evidenceText = params.evidenceItems
      .map((e) => `[${e.code} | ${e.epistemicType}] ${e.supportedFact} (${e.sourceUrl})`)
      .join("\n");

    const start = Date.now();
    const resp = await this.parseWithTruncationRetry(
      client,
      (maxTokens, brevityNote) => ({
        model,
        tools: [{ type: "web_search_preview", search_context_size: "low" }],
        max_output_tokens: maxTokens,
        input: [
          {
            role: "developer",
            content:
              "Verify the target contact's current company, title, business unit, and fit for the proposed workflow opportunity. Return at most 2 contacts with concise 1-2 sentence fitExplanation. Distinguish 'workflow_owner' (manages the day-to-day workflow) from 'executive_sponsor' (e.g., CFO/VP Finance overseeing the function). If a requested contact belongs to the wrong business unit or has conflicting employment evidence, mark fitStatus='mismatch' and also surface a better verified contact if found in public sources." +
              (brevityNote ? ` ${brevityNote}` : ""),
          },
          {
            role: "user",
            content: `Target company: ${params.company.name} (${params.company.domain})\nProposed opportunity: ${params.opportunity.title} (${params.opportunity.businessFunction})\nRequested contact: ${params.requestedContact ?? "None specified — find the strongest verified workflow owner or executive sponsor"}\n\nExisting evidence:\n${evidenceText}`,
          },
        ],
        text: {
          format: zodTextFormat(ContactVerifySchema, "verify_contact"),
        },
      }),
      2000
    );

    return {
      data: resp.output_parsed?.contacts ?? [],
      usage: [
        {
          stage: "verify_contact",
          model,
          callKind: "web_search_contact_verify",
          inputTokens: resp.usage?.input_tokens ?? 0,
          outputTokens: resp.usage?.output_tokens ?? 0,
          durationMs: Date.now() - start,
        },
      ],
    };
  }

  async generateDraft(params: {
    company: VerifiedCompany;
    opportunity: CandidateOpportunityInput;
    contact: VerifiedContactInput;
    evidenceItems: PersistedEvidenceItem[];
    revisionFeedback?: string | null;
    repResolution?: RepResolution | null;
  }): Promise<ProviderResult<GeneratedDraftPayload>> {
    const { client, env } = this.getClientAndEnv();
    const model = env.models.synthesis;
    await this.ensureModelAvailable(client, model);

    const evidenceText = params.evidenceItems
      .filter((e) => e.epistemicType === "fact" || e.epistemicType === "hypothesis")
      .map((e) => `[${e.code} | ${e.epistemicType}] ${e.supportedFact} | Excerpt: "${e.excerpt}"`)
      .join("\n");

    const start = Date.now();
    const resp = await this.parseWithTruncationRetry(
      client,
      (maxTokens, brevityNote) => ({
        model,
        max_output_tokens: maxTokens,
        input: [
          {
            role: "developer",
            content:
              `Write a personalized B2B outreach email from a Zamp AI sales rep. Rules:\n- 70–120 words in body.\n- Open on a verified fact tied to the prospect's role.\n- Ask ONE useful discovery question (phrase plausible but unverified pain points as questions).\n- Propose ONE specific step Zamp could automate while explicitly preserving critical human approval checkpoints.\n- Close with a low-pressure CTA.\n- Return exact verbatim sentence spans in 'claims' citing EV-* and ZAMP-SRC-* IDs.${brevityNote ? `\n${brevityNote}` : ""}\n\n${formatZampProfileForPrompt()}`,
          },
          {
            role: "user",
            content: `Company: ${params.company.name}\nProspect: ${params.contact.name}, ${params.contact.title} (${params.contact.roleType})\nOpportunity: ${params.opportunity.title}\nProposed step: ${params.opportunity.proposedAutomatedStep}\nHuman controls to preserve: ${params.opportunity.humanControlsToPreserve.join("; ")}\n${params.repResolution ? `REP RESOLUTION (${params.repResolution.action}): ${params.repResolution.note || "Rep chose to proceed with discovery-framed outreach respecting any partial automation or open questions."}\n` : ""}${params.revisionFeedback ? `REVISION REQUIRED: ${params.revisionFeedback}\n` : ""}\nEvidence:\n${evidenceText}`,
          },
        ],
        text: {
          format: zodTextFormat(DraftGenerationSchema, "generate_draft"),
        },
      }),
      2000
    );

    const parsed = resp.output_parsed;
    if (!parsed) {
      throw new Error("OpenAI returned an empty draft response.");
    }

    return {
      data: parsed,
      usage: [
        {
          stage: "draft_and_check",
          model,
          callKind: params.revisionFeedback ? "draft_revision" : "draft_generation",
          inputTokens: resp.usage?.input_tokens ?? 0,
          outputTokens: resp.usage?.output_tokens ?? 0,
          durationMs: Date.now() - start,
        },
      ],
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
  }): Promise<ProviderResult<ClaimVerificationReport>> {
    const { client, env } = this.getClientAndEnv();
    const model = env.models.verification;
    await this.ensureModelAvailable(client, model);

    const targetEv = params.citedTargetEvidence
      .map((e) => `[${e.code} | ${e.epistemicType}] ${e.supportedFact} | Excerpt: "${e.excerpt}"`)
      .join("\n");
    const zampEv = params.citedZampSources
      .map((s) => `[${s.id}] ${s.title}: ${s.approvedSummary}`)
      .join("\n");

    const start = Date.now();
    const resp = await this.parseWithTruncationRetry(
      client,
      (maxTokens, brevityNote) => ({
        model,
        max_output_tokens: maxTokens,
        input: [
          {
            role: "developer",
            content:
              "You are an independent strict fact-checker. Verify BOTH claims about the prospect/company AND claims about Zamp AI against the supplied evidence excerpts only. Fail any unsupported metric, unapproved customer claim, omitted required human approval checkpoint, or asserted unverified pain point." +
              (brevityNote ? ` ${brevityNote}` : ""),
          },
          {
            role: "user",
            content: `Target: ${params.company.name} | Contact: ${params.contact.name} (${params.contact.title})\nRequired human approvals to preserve: ${params.opportunity.humanControlsToPreserve.join("; ")}\n${params.repResolution ? `Rep resolution applied: ${params.repResolution.action} (${params.repResolution.note || "discovery framing"})\n` : ""}\nSUBJECT: ${params.draft.subject}\nBODY:\n${params.draft.body}\n\nCLAIMS TO CHECK:\n${JSON.stringify(params.draft.claims, null, 2)}\n\nTARGET EVIDENCE:\n${targetEv}\n\nAPPROVED ZAMP SOURCES:\n${zampEv}`,
          },
        ],
        text: {
          format: zodTextFormat(ClaimVerificationSchema, "verify_draft_claims"),
        },
      }),
      2000
    );

    const parsed = resp.output_parsed;
    if (!parsed) {
      throw new Error("OpenAI returned an empty claim verification response.");
    }

    return {
      data: parsed,
      usage: [
        {
          stage: "draft_and_check",
          model,
          callKind: "claim_verification",
          inputTokens: resp.usage?.input_tokens ?? 0,
          outputTokens: resp.usage?.output_tokens ?? 0,
          durationMs: Date.now() - start,
        },
      ],
    };
  }
}

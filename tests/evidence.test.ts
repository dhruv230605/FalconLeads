import { describe, expect, it } from "vitest";
import {
  buildVerifiedEvidenceItems,
  canonicalizeUrl,
  deduplicateSources,
  verifyQuoteInSource,
} from "@/lib/pipeline/evidence";
import { extractPlainTextFromHtml } from "@/lib/research/fetcher";
import type { RawEvidenceInput, RawSourceInput } from "@/lib/types";

describe("evidence verification & deduplication", () => {
  it("canonicalizes tracking parameters and deduplicates identical job postings", () => {
    const raw: RawSourceInput[] = [
      {
        code: "SRC-1",
        track: "workflow",
        url: "https://job-boards.greenhouse.io/onenergy/jobs/4465300009",
        title: "Vendor Master Analyst — ON.energy",
        publisher: "Greenhouse",
        publishedDate: "2026-03-04",
        accessStatus: "captured",
        accessNote: null,
        capturedText:
          "Collect and validate vendor onboarding packets, including W-9 tax forms, insurance certificates, and coordinate mandatory handoff to Treasury for bank callback verification.",
        snippet: "Collect and validate vendor onboarding packets",
        isOfficial: true,
      },
      {
        code: "SRC-2",
        track: "workflow",
        url: "https://job-boards.greenhouse.io/onenergy/jobs/4465300009?utm_source=indeed&gh_src=agg",
        title: "Vendor Master Analyst — ON.energy",
        publisher: "Indeed Mirror",
        publishedDate: "2026-03-05",
        accessStatus: "captured",
        accessNote: null,
        capturedText:
          "Collect and validate vendor onboarding packets, including W-9 tax forms, insurance certificates, and coordinate mandatory handoff to Treasury for bank callback verification.",
        snippet: "Collect and validate vendor onboarding packets",
        isOfficial: false,
      },
      {
        code: "SRC-3",
        track: "workflow",
        url: "https://aggregator.example.com/jobs/onenergy-vendor-master-copy",
        title: "Vendor Master Analyst — ON.energy (Repost)",
        publisher: "Aggregator",
        publishedDate: "2026-03-06",
        accessStatus: "captured",
        accessNote: null,
        capturedText:
          "Collect and validate vendor onboarding packets, including W-9 tax forms, insurance certificates, and coordinate mandatory handoff to Treasury for bank callback verification.",
        snippet: null,
        isOfficial: false,
      },
    ];

    expect(canonicalizeUrl(raw[1].url)).toBe(canonicalizeUrl(raw[0].url));
    const deduped = deduplicateSources(raw);
    expect(deduped[0].isDuplicate).toBe(false);
    expect(deduped[1].isDuplicate).toBe(true);
    expect(deduped[1].duplicateOfCode).toBe("SRC-1");
    expect(deduped[2].isDuplicate).toBe(true);
    expect(deduped[2].duplicateOfCode).toBe("SRC-1");
  });

  it("verifies verbatim quotes and downgrades inaccessible or mismatched quotes", () => {
    const ok = verifyQuoteInSource(
      "mandatory handoff to Treasury for bank callback verification",
      "Coordinate mandatory handoff to Treasury for bank callback verification before payment.",
      "captured"
    );
    expect(ok.quoteVerified).toBe(true);

    const blocked = verifyQuoteInSource(
      "Accounts Payable Manager at ON.energy",
      null,
      "blocked"
    );
    expect(blocked.quoteVerified).toBe(false);

    const fabricated = verifyQuoteInSource(
      "ON.energy processes 50,000 invoices per month using SAP",
      "Coordinate mandatory handoff to Treasury for bank callback verification before payment.",
      "captured"
    );
    expect(fabricated.quoteVerified).toBe(false);
  });

  it("marks older plans superseded and flags unresolved material conflicts", () => {
    const sources: RawSourceInput[] = [
      {
        code: "SRC-1",
        track: "existing_automation",
        url: "https://example.com/2025-plan",
        title: "2025 Plan",
        publisher: "Example Co",
        publishedDate: "2025-04-10",
        accessStatus: "captured",
        accessNote: null,
        capturedText: "Example Co plans to evaluate invoice matching later in 2025.",
        snippet: null,
        isOfficial: true,
      },
      {
        code: "SRC-2",
        track: "existing_automation",
        url: "https://example.com/2026-update",
        title: "2026 Update",
        publisher: "Example Co",
        publishedDate: "2026-02-18",
        accessStatus: "captured",
        accessNote: null,
        capturedText: "Update: Example Co paused the 2025 invoice matching rollout.",
        snippet: null,
        isOfficial: true,
      },
      {
        code: "SRC-3",
        track: "existing_automation",
        url: "https://partner.example.com/pr",
        title: "Partner PR",
        publisher: "Partner",
        publishedDate: "2026-03-04",
        accessStatus: "captured",
        accessNote: null,
        capturedText: "Example Co automated 100% of North America 3-way matching live.",
        snippet: null,
        isOfficial: false,
      },
      {
        code: "SRC-4",
        track: "workflow",
        url: "https://jobs.example.com/ap",
        title: "AP Specialist Job",
        publisher: "Example Co",
        publishedDate: "2026-03-12",
        accessStatus: "captured",
        accessNote: null,
        capturedText: "Perform daily manual 3-way invoice matching across North America.",
        snippet: null,
        isOfficial: true,
      },
    ];

    const deduped = deduplicateSources(sources);
    const rawEv: RawEvidenceInput[] = [
      {
        code: "EV-1",
        sourceCode: "SRC-1",
        track: "existing_automation",
        epistemicType: "fact",
        excerpt: "Example Co plans to evaluate invoice matching later in 2025.",
        supportedFact: "2025 roadmap plan",
        topicKey: "roadmap",
        polarity: "neutral",
        isPlanOrRoadmap: true,
        supersedesTopic: null,
        contradictsClaim: null,
        publishedDate: "2025-04-10",
        confidence: "medium",
        notes: null,
      },
      {
        code: "EV-2",
        sourceCode: "SRC-2",
        track: "existing_automation",
        epistemicType: "fact",
        excerpt: "Update: Example Co paused the 2025 invoice matching rollout.",
        supportedFact: "2026 official update paused rollout",
        topicKey: "roadmap",
        polarity: "supports",
        isPlanOrRoadmap: false,
        supersedesTopic: "roadmap",
        contradictsClaim: null,
        publishedDate: "2026-02-18",
        confidence: "high",
        notes: null,
      },
      {
        code: "EV-3",
        sourceCode: "SRC-3",
        track: "existing_automation",
        epistemicType: "fact",
        excerpt: "Example Co automated 100% of North America 3-way matching live.",
        supportedFact: "Partner says automated",
        topicKey: "na_matching",
        polarity: "contradicts",
        isPlanOrRoadmap: false,
        supersedesTopic: null,
        contradictsClaim: "manual",
        publishedDate: "2026-03-04",
        confidence: "medium",
        notes: null,
      },
      {
        code: "EV-4",
        sourceCode: "SRC-4",
        track: "workflow",
        epistemicType: "fact",
        excerpt: "Perform daily manual 3-way invoice matching across North America.",
        supportedFact: "Careers page says manual",
        topicKey: "na_matching",
        polarity: "supports",
        isPlanOrRoadmap: false,
        supersedesTopic: null,
        contradictsClaim: "automated",
        publishedDate: "2026-03-12",
        confidence: "high",
        notes: null,
      },
    ];

    const built = buildVerifiedEvidenceItems(rawEv, deduped);
    const ev1 = built.find((e) => e.code === "EV-1")!;
    const ev2 = built.find((e) => e.code === "EV-2")!;
    const ev3 = built.find((e) => e.code === "EV-3")!;
    const ev4 = built.find((e) => e.code === "EV-4")!;

    expect(ev1.epistemicType).toBe("superseded");
    expect(ev1.supersededByCode).toBe("EV-2");
    expect(ev2.epistemicType).toBe("fact");
    expect(ev3.epistemicType).toBe("conflict");
    expect(ev3.unresolvedConflict).toBe(true);
    expect(ev4.unresolvedConflict).toBe(true);
    expect(ev4.conflictWithCodes).toContain("EV-3");
  });

  it("decodes decimal and hex HTML entities in titles and body text", () => {
    const html = `<html><head><title>Coordonnateur des op&#xE9;rations &#8212; Montreal</title></head><body><p>Gestion des op&#xE9;rations et factures.</p></body></html>`;
    const parsed = extractPlainTextFromHtml(html);
    expect(parsed.title).toBe("Coordonnateur des opérations — Montreal");
    expect(parsed.text).toContain("opérations");
  });
});

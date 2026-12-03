import type {
  EpistemicType,
  PersistedEvidenceItem,
  PersistedSource,
  RawEvidenceInput,
  RawSourceInput,
  SourceAccessStatus,
} from "@/lib/types";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "gh_src",
]);

export function canonicalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = "";
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    parsed.hostname = host;

    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.searchParams.sort();
    let out = parsed.toString();
    if (out.endsWith("/") && parsed.pathname !== "/") {
      out = out.slice(0, -1);
    }
    return out;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

function normalizeForComparison(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/[^a-z0-9\s'"-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function ngrams(text: string, n = 5): Set<string> {
  const tokens = normalizeForComparison(text).split(" ").filter(Boolean);
  const grams = new Set<string>();
  if (tokens.length < n) {
    if (tokens.length > 0) grams.add(tokens.join(" "));
    return grams;
  }
  for (let i = 0; i <= tokens.length - n; i++) {
    grams.add(tokens.slice(i, i + n).join(" "));
  }
  return grams;
}

export function jaccardSimilarity(a: string, b: string): number {
  const setA = ngrams(a, 5);
  const setB = ngrams(b, 5);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function deduplicateSources(
  rawSources: RawSourceInput[]
): Array<Omit<PersistedSource, "id" | "runId" | "createdAt">> {
  const kept: Array<Omit<PersistedSource, "id" | "runId" | "createdAt">> = [];

  for (const raw of rawSources) {
    const canonicalUrl = canonicalizeUrl(raw.url);
    const bodyText = raw.capturedText || raw.snippet || raw.title;

    let duplicateOfCode: string | null = null;

    // Prefer keeping official / captured primary sources first by sorting upstream or checking existing
    for (const prev of kept) {
      if (prev.isDuplicate) continue;
      if (prev.canonicalUrl === canonicalUrl) {
        duplicateOfCode = prev.code;
        break;
      }

      const prevBody = prev.capturedText || prev.snippet || prev.title;
      const titleMatch =
        normalizeForComparison(prev.title) === normalizeForComparison(raw.title) &&
        normalizeForComparison(raw.title).length > 15;
      const textSim = jaccardSimilarity(prevBody, bodyText);
      if (textSim >= 0.78 || (titleMatch && textSim >= 0.55)) {
        duplicateOfCode = prev.code;
        break;
      }
    }

    kept.push({
      ...raw,
      canonicalUrl,
      isDuplicate: duplicateOfCode !== null,
      duplicateOfCode,
    });
  }

  return kept;
}

export function verifyQuoteInSource(
  excerpt: string,
  capturedText: string | null,
  accessStatus: SourceAccessStatus
): { quoteVerified: boolean; reason: string } {
  if (
    accessStatus === "inaccessible" ||
    accessStatus === "paywalled" ||
    accessStatus === "blocked" ||
    accessStatus === "snippet_only"
  ) {
    return {
      quoteVerified: false,
      reason: `Source is ${accessStatus}; excerpt comes from snippet/metadata only and cannot be verified against full captured page text.`,
    };
  }

  if (!capturedText || capturedText.trim().length === 0) {
    return {
      quoteVerified: false,
      reason: "No captured source text available to verify quote.",
    };
  }

  const normExcerpt = normalizeForComparison(excerpt);
  const normCaptured = normalizeForComparison(capturedText);

  if (normExcerpt.length < 12) {
    return {
      quoteVerified: false,
      reason: "Excerpt is too short (< 12 chars) for reliable quote matching.",
    };
  }

  if (normCaptured.includes(normExcerpt)) {
    return {
      quoteVerified: true,
      reason: "Exact normalized quote matched in captured source text.",
    };
  }

  // Support ellipsis-trimmed excerpts (e.g. "first phrase ... second phrase")
  const segments = normExcerpt
    .split(/\s+\.\.\.\s+|\.\.\./)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  if (segments.length > 1 && segments.every((seg) => normCaptured.includes(seg))) {
    return {
      quoteVerified: true,
      reason: "All ellipsis-separated segments matched in captured source text.",
    };
  }

  // Fallback token-window overlap (>= 90% of excerpt tokens present in a tight window)
  const excerptTokens = normExcerpt.split(" ").filter(Boolean);
  const capturedTokens = normCaptured.split(" ").filter(Boolean);
  if (excerptTokens.length >= 6 && capturedTokens.length >= excerptTokens.length) {
    const windowSize = Math.ceil(excerptTokens.length * 1.25);
    const excerptSet = new Set(excerptTokens);
    for (let i = 0; i <= capturedTokens.length - excerptTokens.length; i++) {
      const slice = capturedTokens.slice(i, i + windowSize);
      const sliceSet = new Set(slice);
      let hits = 0;
      for (const t of excerptSet) {
        if (sliceSet.has(t)) hits++;
      }
      if (hits / excerptSet.size >= 0.9) {
        return {
          quoteVerified: true,
          reason: "Quote verified via >=90% contiguous token-window match in captured text.",
        };
      }
    }
  }

  return {
    quoteVerified: false,
    reason: "Excerpt could not be matched in captured source text.",
  };
}

function parseSortableDate(dateStr: string | null): number {
  if (!dateStr) return 0;
  const ts = Date.parse(dateStr);
  return Number.isNaN(ts) ? 0 : ts;
}

export function buildVerifiedEvidenceItems(
  rawItems: RawEvidenceInput[],
  persistedSources: Array<Omit<PersistedSource, "id" | "runId" | "createdAt">>
): Array<Omit<PersistedEvidenceItem, "id" | "runId" | "createdAt">> {
  const sourceByCode = new Map(persistedSources.map((s) => [s.code, s]));

  // Map duplicate source codes to primary source if needed, and drop evidence attached only to duplicates
  const built: Array<Omit<PersistedEvidenceItem, "id" | "runId" | "createdAt">> = [];

  for (const raw of rawItems) {
    const source = sourceByCode.get(raw.sourceCode);
    if (!source) continue;
    if (source.isDuplicate) continue;

    const quoteCheck = verifyQuoteInSource(
      raw.excerpt,
      source.capturedText,
      source.accessStatus
    );

    let epistemicType: EpistemicType = raw.epistemicType;
    if (
      source.accessStatus === "inaccessible" ||
      source.accessStatus === "paywalled" ||
      source.accessStatus === "blocked" ||
      source.accessStatus === "snippet_only"
    ) {
      epistemicType = "inaccessible";
    } else if (!quoteCheck.quoteVerified && epistemicType === "fact") {
      // Downgrade unverified quote claims to hypothesis so we never present unverified quotes as facts
      epistemicType = "hypothesis";
    }

    built.push({
      ...raw,
      epistemicType,
      publishedDate: raw.publishedDate ?? source.publishedDate,
      sourceUrl: source.url,
      publisher: source.publisher,
      sourceTitle: source.title,
      accessStatus: source.accessStatus,
      quoteVerified: quoteCheck.quoteVerified,
      quoteMatchReason: quoteCheck.reason,
      supersededByCode: null,
      supersedingReason: null,
      conflictWithCodes: [],
      unresolvedConflict: false,
    });
  }

  return resolveConflictsAndSuperseding(built, sourceByCode);
}

export function resolveConflictsAndSuperseding(
  items: Array<Omit<PersistedEvidenceItem, "id" | "runId" | "createdAt">>,
  sourceByCode: Map<string, Omit<PersistedSource, "id" | "runId" | "createdAt">>
): Array<Omit<PersistedEvidenceItem, "id" | "runId" | "createdAt">> {
  const result = items.map((item) => ({
    ...item,
    conflictWithCodes: [...item.conflictWithCodes],
  }));

  // 1. Resolve superseded items:
  // A newer official item (or explicit supersedesTopic match) supersedes an older plan/roadmap or earlier statement on the same topicKey.
  for (const newer of result) {
    if (newer.epistemicType === "inaccessible") continue;
    const newerSource = sourceByCode.get(newer.sourceCode);
    const newerTs = parseSortableDate(newer.publishedDate);
    const newerIsOfficial = newerSource?.isOfficial ?? false;

    for (const older of result) {
      if (older.code === newer.code) continue;
      if (older.epistemicType === "inaccessible") continue;

      const sameTopic =
        older.topicKey === newer.topicKey ||
        (newer.supersedesTopic !== null && newer.supersedesTopic === older.topicKey);

      if (!sameTopic) continue;

      const olderTs = parseSortableDate(older.publishedDate);
      const explicitSupersede =
        newer.supersedesTopic === older.topicKey && (newerTs === 0 || newerTs >= olderTs);
      const newerOfficialUpdatesOlderPlan =
        newerIsOfficial &&
        older.isPlanOrRoadmap &&
        newerTs > olderTs &&
        newerTs > 0;

      if (explicitSupersede || newerOfficialUpdatesOlderPlan) {
        older.epistemicType = "superseded";
        older.supersededByCode = newer.code;
        older.supersedingReason = `Superseded by newer official source ${newer.code} (${newer.publishedDate ?? "recent"}).`;
      }
    }
  }

  // 2. Detect unresolved conflicts among active (non-superseded, non-inaccessible) items on the same topicKey
  const byTopic = new Map<string, typeof result>();
  for (const item of result) {
    if (item.epistemicType === "superseded" || item.epistemicType === "inaccessible") {
      continue;
    }
    const list = byTopic.get(item.topicKey) ?? [];
    list.push(item);
    byTopic.set(item.topicKey, list);
  }

  for (const [, group] of byTopic) {
    if (group.length < 2) continue;
    const hasSupport = group.some((i) => i.polarity === "supports");
    const hasContradict = group.some((i) => i.polarity === "contradicts");
    const explicitConflict = group.some((i) => i.contradictsClaim !== null);

    if ((hasSupport && hasContradict) || (explicitConflict && group.length >= 2)) {
      const codes = group.map((i) => i.code);
      for (const item of group) {
        item.epistemicType = "conflict";
        item.unresolvedConflict = true;
        item.conflictWithCodes = codes.filter((c) => c !== item.code);
      }
    }
  }

  return result;
}

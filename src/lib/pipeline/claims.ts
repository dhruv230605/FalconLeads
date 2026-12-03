import { getZampSourceById } from "@config/zamp";
import type {
  DraftClaimSpan,
  GeneratedDraftPayload,
  PersistedDraft,
  PersistedEvidenceItem,
} from "@/lib/types";

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function normalizeSentence(s: string): string {
  return s
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export interface CodeClaimValidationResult {
  passed: boolean;
  wordCount: number;
  wordCountOk: boolean;
  claims: DraftClaimSpan[];
  failures: string[];
}

export function validateDraftClaimsInCode(params: {
  draft: Pick<GeneratedDraftPayload, "subject" | "body" | "claims">;
  evidenceItems: Array<
    Pick<PersistedEvidenceItem, "code" | "epistemicType" | "quoteVerified" | "unresolvedConflict">
  >;
}): CodeClaimValidationResult {
  const evByCode = new Map(params.evidenceItems.map((e) => [e.code, e]));
  const fullDraftNorm = normalizeSentence(`${params.draft.subject} ${params.draft.body}`);
  const wordCount = countWords(params.draft.body);
  const wordCountOk = wordCount >= 65 && wordCount <= 130;

  const failures: string[] = [];
  if (!wordCountOk) {
    failures.push(`Email body word count is ${wordCount} (expected ~70–120 words, hard bounds 65–130).`);
  }

  if (params.draft.claims.length === 0) {
    failures.push("Draft did not provide any claim-to-evidence span mappings.");
  }

  const claims: DraftClaimSpan[] = params.draft.claims.map((claim, idx) => {
    const id = `claim_${idx + 1}`;
    const spanNorm = normalizeSentence(claim.sentenceText);
    const spanPresent = spanNorm.length > 0 && fullDraftNorm.includes(spanNorm);

    const issues: string[] = [];
    if (!spanPresent) {
      issues.push("Claim sentence was not found verbatim in the draft subject/body.");
    }
    if (claim.evidenceIds.length === 0) {
      issues.push("Claim has zero supporting evidence IDs.");
    }

    for (const evId of claim.evidenceIds) {
      if (evId.startsWith("ZAMP-SRC-")) {
        if (!getZampSourceById(evId)) {
          issues.push(`Unknown Zamp source ID "${evId}".`);
        }
      } else {
        const ev = evByCode.get(evId);
        if (!ev) {
          issues.push(`Cited evidence ID "${evId}" does not exist in this run.`);
        } else if (ev.epistemicType === "inaccessible") {
          issues.push(`Cannot cite inaccessible/snippet-only evidence "${evId}" as verified fact.`);
        } else if (ev.epistemicType === "superseded") {
          issues.push(`Cannot cite superseded evidence "${evId}".`);
        } else if (ev.unresolvedConflict || ev.epistemicType === "conflict") {
          issues.push(`Cannot assert conflicted evidence "${evId}" as fact.`);
        } else if (ev.epistemicType === "fact" && !ev.quoteVerified) {
          issues.push(`Cited fact "${evId}" failed verbatim quote verification.`);
        }
      }
    }

    const codeCheckPassed = issues.length === 0;
    if (!codeCheckPassed) {
      failures.push(`Claim ${idx + 1}: ${issues.join(" ")}`);
    }

    return {
      id,
      sentenceText: claim.sentenceText,
      claimTarget: claim.claimTarget,
      evidenceIds: claim.evidenceIds,
      codeCheckPassed,
      codeCheckNote: codeCheckPassed
        ? `Verified IDs (${claim.evidenceIds.join(", ")}) and draft text match.`
        : issues.join(" "),
      llmCheckPassed: null,
      llmCheckNote: null,
      stale: false,
    };
  });

  return {
    passed: failures.length === 0,
    wordCount,
    wordCountOk,
    claims,
    failures,
  };
}

export function detectMaterialEdit(
  previousDraft: Pick<PersistedDraft, "subject" | "body" | "claims">,
  nextSubject: string,
  nextBody: string
): { isMaterialEdit: boolean; updatedClaims: DraftClaimSpan[] } {
  const prevSubjectNorm = normalizeSentence(previousDraft.subject);
  const prevBodyNorm = normalizeSentence(previousDraft.body);
  const nextSubjectNorm = normalizeSentence(nextSubject);
  const nextBodyNorm = normalizeSentence(nextBody);

  if (prevSubjectNorm === nextSubjectNorm && prevBodyNorm === nextBodyNorm) {
    return { isMaterialEdit: false, updatedClaims: previousDraft.claims };
  }

  const nextCombinedNorm = `${nextSubjectNorm} ${nextBodyNorm}`;
  const updatedClaims = previousDraft.claims.map((claim) => {
    const claimNorm = normalizeSentence(claim.sentenceText);
    const unchanged = claimNorm.length > 0 && nextCombinedNorm.includes(claimNorm);
    if (unchanged) {
      return claim;
    }
    return {
      ...claim,
      stale: true,
      codeCheckNote: "Sentence was edited or removed; click Re-check draft to re-verify.",
      llmCheckNote: "Stale after rep edit — re-verification required.",
    };
  });

  // Even if existing claim sentences weren't touched, adding new text to the body is a material edit
  const anyNewText = nextBodyNorm.length !== prevBodyNorm.length || nextSubjectNorm !== prevSubjectNorm;
  if (anyNewText && updatedClaims.every((c) => !c.stale)) {
    // Mark all claims stale if subject/body changed materially so rep re-verifies new wording
    return {
      isMaterialEdit: true,
      updatedClaims: updatedClaims.map((c) => ({
        ...c,
        stale: true,
        llmCheckNote: "Draft edited by rep; re-check recommended before sending.",
      })),
    };
  }

  return {
    isMaterialEdit: true,
    updatedClaims,
  };
}

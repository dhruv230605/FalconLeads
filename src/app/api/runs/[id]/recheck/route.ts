import { NextRequest, NextResponse } from "next/server";
import { ZAMP_SELLER_PROFILE } from "@config/zamp";
import {
  appendRunEvent,
  getRunDetail,
  recordLlmUsage,
  updateDraftVerification,
} from "@/lib/db/repository";
import { validateDraftClaimsInCode } from "@/lib/pipeline/claims";
import { LiveOpenAIProvider } from "@/lib/providers/live-openai";
import { ReplayFixtureProvider } from "@/lib/providers/replay-fixture";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const detail = getRunDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }
  const latest = detail.drafts[0];
  if (!latest) {
    return NextResponse.json({ error: "No draft exists to re-check." }, { status: 400 });
  }
  if (!detail.run.verifiedCompany) {
    return NextResponse.json({ error: "Run has no verified company." }, { status: 400 });
  }

  const selectedOpp =
    detail.opportunities.find((o) => o.isSelected) ?? detail.opportunities[0];
  const primaryContact =
    detail.contacts.find((c) => c.recommended) ?? detail.contacts[0];
  if (!selectedOpp || !primaryContact) {
    return NextResponse.json(
      { error: "Missing selected opportunity or contact context for re-check." },
      { status: 400 }
    );
  }

  const provider =
    detail.run.executionMode === "live"
      ? new LiveOpenAIProvider()
      : new ReplayFixtureProvider();

  try {
    const codeCheck = validateDraftClaimsInCode({
      draft: {
        subject: latest.subject,
        body: latest.body,
        claims: latest.claims.map((c) => ({
          sentenceText: c.sentenceText,
          claimTarget: c.claimTarget,
          evidenceIds: c.evidenceIds,
        })),
      },
      evidenceItems: detail.evidenceItems,
    });

    const verifyRes = await provider.verifyDraftClaims({
      draft: {
        subject: latest.subject,
        body: latest.body,
        claims: latest.claims.map((c) => ({
          sentenceText: c.sentenceText,
          claimTarget: c.claimTarget,
          evidenceIds: c.evidenceIds,
        })),
      },
      citedTargetEvidence: detail.evidenceItems,
      citedZampSources: ZAMP_SELLER_PROFILE.sources,
      company: detail.run.verifiedCompany,
      opportunity: selectedOpp,
      contact: primaryContact,
      fixtureKey: detail.run.fixtureKey,
    });

    for (const u of verifyRes.usage) {
      recordLlmUsage({
        runId: id,
        stage: u.stage,
        model: u.model,
        callKind: "manual_recheck",
        inputTokens: u.inputTokens,
        outputTokens: u.outputTokens,
        durationMs: u.durationMs,
      });
    }

    const updatedClaims = codeCheck.claims.map((c, idx) => {
      const llmRes = verifyRes.data.claimResults[idx];
      return {
        ...c,
        llmCheckPassed: llmRes ? llmRes.passed : verifyRes.data.overallPassed,
        llmCheckNote: llmRes ? llmRes.reason : verifyRes.data.summary,
        stale: false,
      };
    });

    const passed = codeCheck.passed && verifyRes.data.overallPassed;
    const summary = passed
      ? verifyRes.data.summary
      : [...codeCheck.failures, verifyRes.data.summary].filter(Boolean).join(" ");

    updateDraftVerification({
      draftId: latest.id,
      claims: updatedClaims,
      verificationStatus: passed ? "verified" : "failed",
      verificationSummary: summary,
    });

    appendRunEvent({
      runId: id,
      stage: "draft_and_check",
      eventType: "draft_rechecked",
      status: passed ? "completed" : "warning",
      message: passed
        ? `Re-checked draft v${latest.version}: all claims verified.`
        : `Re-checked draft v${latest.version}: verification flagged issue(s) — ${summary}`,
    });

    return NextResponse.json({
      ok: true,
      passed,
      summary,
      claims: updatedClaims,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

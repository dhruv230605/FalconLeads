import { NextRequest, NextResponse } from "next/server";
import { appendRunEvent, getRunDetail, markDraftReviewed } from "@/lib/db/repository";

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
    return NextResponse.json({ error: "No draft exists to mark reviewed." }, { status: 400 });
  }

  const reviewedAt = markDraftReviewed(latest.id);
  appendRunEvent({
    runId: id,
    stage: "draft_and_check",
    eventType: "draft_marked_reviewed",
    status: "completed",
    message: `Sales rep marked draft v${latest.version} as human-reviewed.`,
  });

  return NextResponse.json({ ok: true, draftId: latest.id, reviewedAt });
}

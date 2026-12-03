import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appendRunEvent, getRunDetail, saveDraftVersion } from "@/lib/db/repository";
import { countWords, detectMaterialEdit } from "@/lib/pipeline/claims";

const EditDraftSchema = z.object({
  subject: z.string().trim().min(1, "Subject cannot be empty"),
  body: z.string().trim().min(1, "Body cannot be empty"),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const detail = getRunDetail(id);
  if (!detail) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }
  const latest = detail.drafts[0];
  if (!latest) {
    return NextResponse.json({ error: "No draft exists for this run." }, { status: 400 });
  }

  const body = await req.json();
  const parsed = EditDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid draft update" },
      { status: 400 }
    );
  }

  const editCheck = detectMaterialEdit(latest, parsed.data.subject, parsed.data.body);
  if (!editCheck.isMaterialEdit) {
    return NextResponse.json({ draft: latest, unchanged: true });
  }

  const wordCount = countWords(parsed.data.body);
  const newDraft = saveDraftVersion({
    runId: id,
    subject: parsed.data.subject,
    body: parsed.data.body,
    wordCount,
    claims: editCheck.updatedClaims,
    verificationStatus: "stale",
    verificationSummary:
      "Draft edited by rep. Affected claim checks are marked stale—click Re-check draft to re-verify.",
    editedByRep: true,
  });

  appendRunEvent({
    runId: id,
    stage: "draft_and_check",
    eventType: "draft_edited",
    status: "warning",
    message: `Rep saved draft v${newDraft.version} (${wordCount} words); affected claims marked stale for re-verification.`,
  });

  return NextResponse.json({ draft: newDraft, unchanged: false });
}

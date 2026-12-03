import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRunById, submitHoldResolution } from "@/lib/db/repository";

const ResolveHoldSchema = z.object({
  action: z.enum([
    "narrow_scope",
    "resolve_conflict",
    "add_context",
    "override_and_draft",
  ]),
  selectedOpportunityId: z.string().nullable().optional().default(null),
  preferredEvidenceCode: z.string().nullable().optional().default(null),
  contactOverride: z.string().nullable().optional().default(null),
  note: z.string().max(800).optional().default(""),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const run = getRunById(id);
  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = ResolveHoldSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid hold resolution request" },
      { status: 400 }
    );
  }

  submitHoldResolution(id, {
    action: parsed.data.action,
    selectedOpportunityId: parsed.data.selectedOpportunityId ?? null,
    preferredEvidenceCode: parsed.data.preferredEvidenceCode ?? null,
    contactOverride: parsed.data.contactOverride ?? null,
    note: parsed.data.note ?? "",
  });

  return NextResponse.json({ ok: true, runId: id, status: "resuming" });
}

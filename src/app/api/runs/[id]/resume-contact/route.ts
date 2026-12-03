import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRunById, submitContactCorrection } from "@/lib/db/repository";

const ResumeContactSchema = z.object({
  contactInput: z.string().trim().min(1, "Contact name or role is required"),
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
  const parsed = ResumeContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid contact input" },
      { status: 400 }
    );
  }

  submitContactCorrection(id, parsed.data.contactInput);
  return NextResponse.json({ ok: true, runId: id, status: "resuming" });
}

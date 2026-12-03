import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRunById, selectDisambiguationCandidate } from "@/lib/db/repository";

const DisambiguateSchema = z.object({
  name: z.string().min(1),
  domain: z.string().min(1),
  description: z.string().min(1),
  officialUrl: z.string().min(1),
  confidenceNote: z.string().optional().default("Selected by sales rep"),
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
  if (run.status !== "needs_disambiguation") {
    return NextResponse.json(
      { error: `Run is in status "${run.status}", not awaiting disambiguation.` },
      { status: 400 }
    );
  }

  const body = await req.json();
  const parsed = DisambiguateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid disambiguation candidate" }, { status: 400 });
  }

  selectDisambiguationCandidate(id, parsed.data);
  return NextResponse.json({ ok: true, runId: id, status: "resuming" });
}

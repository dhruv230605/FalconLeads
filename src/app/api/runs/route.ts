import { NextRequest, NextResponse } from "next/server";
import { createRun, listRuns } from "@/lib/db/repository";
import { CreateRunInputSchema } from "@/lib/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const runs = listRuns({ q, status });
  return NextResponse.json({ runs });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CreateRunInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 }
      );
    }

    const { run, reused } = createRun({
      companyInput: parsed.data.companyInput,
      contactInput: parsed.data.contactInput || null,
      executionMode: parsed.data.executionMode,
      fixtureKey: parsed.data.fixtureKey ?? null,
      idempotencyKey: parsed.data.idempotencyKey ?? null,
    });

    return NextResponse.json(
      {
        runId: run.id,
        status: run.status,
        reused,
        run,
      },
      { status: reused ? 200 : 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create run" },
      { status: 500 }
    );
  }
}

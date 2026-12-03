import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { getDb } from "@/lib/db";

export async function GET() {
  const env = getServerEnv();
  getDb(env.sqlitePath);
  return NextResponse.json({
    ok: true,
    liveApiConfigured: Boolean(env.openaiApiKey),
    models: env.models,
    sqlitePath: env.sqlitePath,
  });
}

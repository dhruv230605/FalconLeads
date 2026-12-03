import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";

let loaded = false;

function ensureEnvLoaded() {
  if (loaded) return;
  loaded = true;
  const cwd = process.cwd();
  const envLocalPath = path.join(cwd, ".env.local");
  const envPath = path.join(cwd, ".env");
  if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath, override: false });
  }
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

export interface ServerEnvConfig {
  openaiApiKey: string | null;
  models: {
    search: string;
    synthesis: string;
    extraction: string;
    verification: string;
  };
  sqlitePath: string;
  port: number;
}

export function getServerEnv(): ServerEnvConfig {
  ensureEnvLoaded();
  const rawKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  return {
    openaiApiKey: rawKey.length > 0 ? rawKey : null,
    models: {
      search: process.env.OPENAI_MODEL_SEARCH?.trim() || "gpt-6.2-sol",
      synthesis: process.env.OPENAI_MODEL_SYNTHESIS?.trim() || "gpt-6.2-sol",
      extraction: process.env.OPENAI_MODEL_EXTRACTION?.trim() || "gpt-6.2-sol",
      verification: process.env.OPENAI_MODEL_VERIFICATION?.trim() || "gpt-6.2-sol",
    },
    sqlitePath: process.env.SQLITE_PATH?.trim() || "./data/zamp-outreach.db",
    port: Number(process.env.PORT || "3000"),
  };
}

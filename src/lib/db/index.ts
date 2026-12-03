import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { getServerEnv } from "@/lib/env";

const globalForDb = globalThis as unknown as {
  __zampDbInstance?: Database.Database;
  __zampDbPath?: string;
};

function initializeSchema(db: Database.Database) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      idempotency_key TEXT UNIQUE,
      company_input TEXT NOT NULL,
      contact_input TEXT,
      execution_mode TEXT NOT NULL DEFAULT 'replay',
      fixture_key TEXT,
      status TEXT NOT NULL DEFAULT 'queued',
      outcome TEXT,
      current_stage TEXT NOT NULL DEFAULT 'verify_company',
      resume_from_stage TEXT,
      verified_company_json TEXT,
      disambiguation_candidates_json TEXT NOT NULL DEFAULT '[]',
      decision_summary TEXT,
      why_won TEXT,
      runner_up_summary TEXT,
      actionable_next_step TEXT,
      rep_resolution_json TEXT,
      error_message TEXT,
      claimed_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_runs_status ON runs(status);
    CREATE INDEX IF NOT EXISTS idx_runs_created_at ON runs(created_at DESC);

    CREATE TABLE IF NOT EXISTS run_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      stage TEXT NOT NULL,
      track TEXT,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_run_events_run_id ON run_events(run_id, id ASC);

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      track TEXT NOT NULL,
      url TEXT NOT NULL,
      canonical_url TEXT NOT NULL,
      title TEXT NOT NULL,
      publisher TEXT NOT NULL,
      published_date TEXT,
      access_status TEXT NOT NULL,
      access_note TEXT,
      captured_text TEXT,
      snippet TEXT,
      is_official INTEGER NOT NULL DEFAULT 0,
      is_duplicate INTEGER NOT NULL DEFAULT 0,
      duplicate_of_code TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sources_run_id ON sources(run_id, code);

    CREATE TABLE IF NOT EXISTS evidence_items (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      source_code TEXT NOT NULL,
      source_url TEXT NOT NULL,
      publisher TEXT NOT NULL,
      source_title TEXT NOT NULL,
      track TEXT NOT NULL,
      epistemic_type TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      supported_fact TEXT NOT NULL,
      topic_key TEXT NOT NULL,
      polarity TEXT NOT NULL,
      is_plan_or_roadmap INTEGER NOT NULL DEFAULT 0,
      supersedes_topic TEXT,
      contradicts_claim TEXT,
      published_date TEXT,
      confidence TEXT NOT NULL,
      notes TEXT,
      access_status TEXT NOT NULL,
      quote_verified INTEGER NOT NULL DEFAULT 0,
      quote_match_reason TEXT NOT NULL,
      superseded_by_code TEXT,
      superseding_reason TEXT,
      conflict_with_codes_json TEXT NOT NULL DEFAULT '[]',
      unresolved_conflict INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_evidence_run_id ON evidence_items(run_id, code);

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      rank INTEGER NOT NULL,
      title TEXT NOT NULL,
      business_function TEXT NOT NULL,
      current_workflow TEXT NOT NULL,
      proposed_automated_step TEXT NOT NULL,
      human_controls_json TEXT NOT NULL DEFAULT '[]',
      zamp_capability_id TEXT NOT NULL,
      zamp_evidence_ids_json TEXT NOT NULL DEFAULT '[]',
      workflow_evidence_codes_json TEXT NOT NULL DEFAULT '[]',
      timing_evidence_codes_json TEXT NOT NULL DEFAULT '[]',
      timing_trigger_summary TEXT NOT NULL,
      inference_portion TEXT NOT NULL,
      existing_automation_json TEXT NOT NULL,
      suggested_contact_hint TEXT NOT NULL,
      eligible INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      is_selected INTEGER NOT NULL DEFAULT 0,
      gates_json TEXT NOT NULL DEFAULT '[]',
      decision_reason TEXT NOT NULL,
      runner_up_lost_reason TEXT,
      hold_reasons_json TEXT NOT NULL DEFAULT '[]',
      actionable_next_step TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_opportunities_run_id ON opportunities(run_id, rank);

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      company_matches_target INTEGER NOT NULL DEFAULT 0,
      business_unit TEXT NOT NULL,
      role_type TEXT NOT NULL,
      fit_status TEXT NOT NULL,
      fit_explanation TEXT NOT NULL,
      verification_evidence_codes_json TEXT NOT NULL DEFAULT '[]',
      is_requested_contact INTEGER NOT NULL DEFAULT 0,
      recommended INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_contacts_run_id ON contacts(run_id);

    CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      word_count INTEGER NOT NULL,
      claims_json TEXT NOT NULL DEFAULT '[]',
      verification_status TEXT NOT NULL,
      verification_summary TEXT NOT NULL,
      edited_by_rep INTEGER NOT NULL DEFAULT 0,
      rep_reviewed INTEGER NOT NULL DEFAULT 0,
      rep_reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_drafts_run_id ON drafts(run_id, version DESC);

    CREATE TABLE IF NOT EXISTS llm_usage (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      stage TEXT NOT NULL,
      model TEXT NOT NULL,
      call_kind TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_llm_usage_run_id ON llm_usage(run_id);
  `);

  // Safe migration for pre-existing local SQLite databases
  const cols = db.prepare(`PRAGMA table_info(runs)`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === "rep_resolution_json")) {
    db.exec(`ALTER TABLE runs ADD COLUMN rep_resolution_json TEXT;`);
  }
}

export function getDb(customPath?: string): Database.Database {
  const targetPath = customPath ?? getServerEnv().sqlitePath;
  const resolved = targetPath === ":memory:" ? ":memory:" : path.resolve(process.cwd(), targetPath);

  if (globalForDb.__zampDbInstance && globalForDb.__zampDbPath === resolved) {
    return globalForDb.__zampDbInstance;
  }

  if (globalForDb.__zampDbInstance && globalForDb.__zampDbPath !== resolved) {
    try {
      globalForDb.__zampDbInstance.close();
    } catch {
      // ignore close errors on re-init
    }
  }

  if (resolved !== ":memory:") {
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
  }

  const db = new Database(resolved);
  initializeSchema(db);

  globalForDb.__zampDbInstance = db;
  globalForDb.__zampDbPath = resolved;
  return db;
}

export function closeDbForTests() {
  if (globalForDb.__zampDbInstance) {
    try {
      globalForDb.__zampDbInstance.close();
    } catch {
      // ignore
    }
    globalForDb.__zampDbInstance = undefined;
    globalForDb.__zampDbPath = undefined;
  }
}

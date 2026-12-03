# Architecture & Design Decisions — Zamp Outreach Studio (PS-3 Prototype)

## Purpose
Candidate-built prototype for Zamp AI's AI Solutions Analyst take-home (PS-3). Zamp AI is the seller; a Zamp sales rep researches one target company at a time to answer:
1. **What work could Zamp improve?** (Specific recurring task or handoff)
2. **Who should Zamp talk to?** (Verified current role, distinguishing workflow owner vs. executive sponsor)
3. **Why reach out now?** (Fact vs. hypothesis/inference separation)

All outputs are **draft-only** for human review.

## Local Stack & Execution Model
- **Next.js App Router + TypeScript + Tailwind CSS**: Serves UI and server-only API routes (`/api/**`).
- **SQLite (`better-sqlite3`, WAL mode)**: Persists `runs`, `run_events`, `sources`, `evidence_items`, `opportunities`, `contacts`, `drafts`, and `llm_usage` across refreshes and restarts.
- **Local Background Worker (`worker/index.ts`)**: Polls SQLite for `queued` and `resuming` runs, recovers stale `running` jobs on boot, and executes the 5-stage pipeline while streaming real stage events.
- **Single Start Command**: `npm run dev` runs both web and worker via `concurrently`.

## Live vs. Replay Separation
- **Live Research (`executionMode: 'live'`)**: Uses server-side `OPENAI_API_KEY` with the OpenAI Responses API (`web_search` tool + `zodTextFormat` structured outputs) and server-side HTTP page retrieval (`src/lib/research/fetcher.ts`). Provider or credential errors are recorded as actionable `run_events`; live mode never fabricates fixture output.
- **Fixture Replay (`executionMode: 'replay'`)**: Feeds dated snapshot inputs (`src/fixtures/`) through the exact same deterministic evidence verification, deduplication, conflict/superseding resolution, contact verification, eligibility gating, and claim-validation code (`src/lib/pipeline/*`).

## Pipeline Stages & Deterministic Code Gates
1. **Verify Company (`verify_company`)**: Resolves input to an official domain. Pauses with `needs_disambiguation` if multiple companies plausibly match.
2. **Research (`research`)**: Runs 3 parallel tracks (`workflow`, `triggers`, `existing_automation`). Deduplicates canonical URLs and near-identical text (`Jaccard >= 0.78`), verifies verbatim excerpts against captured text, marks unreachable pages `inaccessible`, resolves `superseded` older plans, and flags unresolved material `conflict` pairs.
3. **Compare Opportunities (`compare_opportunities`)**: Synthesizes up to 3 opportunities mapped to `config/zamp.ts` capabilities, keeping product capabilities distinct from case study outcomes.
4. **Verify Contact (`verify_contact`)**: Verifies target role/employment, classifies `workflow_owner` vs `executive_sponsor` vs `mismatched` vs `unverified`. If a rep-supplied contact is mismatched, preserves Stages 1–3, holds the run, surfaces verified alternatives, and lets the rep resume from Stage 4.
5. **Eligibility Rules & Draft/Check (`draft_and_check`)**:
   - Hard code gates in `src/lib/pipeline/eligibility.ts`: verified company, recurring work fact, supported Zamp capability, no existing automation overlap (or verified manual gap fact for partial coverage), no unresolved material conflict, and verified buyer fit.
   - Held runs show clear reasons and one actionable next step.
   - Eligible drafts (target 70–120 words, preserving critical human approvals) return claim spans mapped to `EV-*` and `ZAMP-SRC-*` IDs, validated in code (`src/lib/pipeline/claims.ts`) and via a separate verification pass (with max 1 revision loop). Material rep edits mark affected checks stale until re-checked.

## Model & Cost Optimization
- Default baseline: `gpt-6.2-sol` across search, synthesis, extraction, and verification.
- Configurable env overrides: `OPENAI_MODEL_EXTRACTION` (can be tested with `gpt-6-luna` for bounded extraction) and `OPENAI_MODEL_VERIFICATION` (can be set to `gpt-6.2-astra` for ambiguous conflict resolution / final claim checks).
- Every LLM call logs model, stage, input/output tokens, and latency to `llm_usage`.
- Search/fetch caps (max 4 fetched pages per track, reused across stages) bound cost and latency.

# Zamp Outreach Studio — Candidate-Built Prototype (PS-3)

A local Next.js, TypeScript, SQLite, and background-worker application built for Zamp AI's AI Solutions Analyst take-home (**PS-3: Personalized Outreach — from prospect to draft**).

**Zamp AI is the seller.** A Zamp sales rep researches one target company at a time to answer three questions before sending any outreach (draft-only):
1. **What work could Zamp improve?** (Specific recurring task or handoff)
2. **Who should Zamp talk to?** (Verified current company/role; distinguishing Workflow Owner from Executive Sponsor)
3. **Why reach out now?** (Fact vs. hypothesis/inference separation)

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment (for Live OpenAI Research):**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` and set your server-side `OPENAI_API_KEY`:
   ```env
   OPENAI_API_KEY=sk-...
   OPENAI_MODEL_SEARCH=gpt-6.2-sol
   OPENAI_MODEL_SYNTHESIS=gpt-6.2-sol
   OPENAI_MODEL_EXTRACTION=gpt-6.2-sol
   OPENAI_MODEL_VERIFICATION=gpt-6.2-sol
   ```
   - `OPENAI_MODEL_EXTRACTION` can be set to `gpt-6-luna` for bounded extraction after establishing a `gpt-6.2-sol` baseline.
   - `OPENAI_MODEL_VERIFICATION` can be set to `gpt-6.2-astra` for ambiguous conflict resolution or final claim verification.
   - Without `OPENAI_API_KEY`, **Fixture Replay** mode runs all pipeline stages, SQLite persistence, deterministic verification, and UI flows locally, while **Live Research** mode surfaces an actionable provider error event.

3. **Start the web app and background worker together:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Other commands:**
   - `npm run typecheck` — TypeScript check (`tsc --noEmit`)
   - `npm run build` — Production Next.js build
   - `npm run start:all` — Production web server + SQLite background worker
   - `npm test` — Vitest unit & end-to-end suite (`tests/`)

## Screens & Pipeline

- **New Run (`/`)**: Target company name/domain, optional contact, Live vs. Replay mode selector, and example scenario presets (prefills inputs; submitting executes the real async workflow).
- **Live Run (`/runs/[id]`)**: Polls SQLite `run_events` showing **Verify company → Research → Compare opportunities → Verify contact → Draft and check**, 3 parallel research tracks (`How the work gets done`, `What changed and who said it`, `What's already automated`), source access status, and company disambiguation when multiple domains match.
- **Review (`/runs/[id]`)**: Editable 70–120 word email draft beside filterable evidence (`Facts`, `Hypotheses`, `Conflicts`, `Superseded`, `Inaccessible`, `Zamp Profile`). Clicking any factual sentence highlights and scrolls to its supporting excerpts. Material edits mark checks stale until re-checked. Held runs explain failed eligibility gates, show why the recommendation won/lost, and provide one actionable next step (plus inline contact correction & resume when held for contact mismatch).
- **History (`/history`)**: Filterable run log persisted in SQLite (`./data/zamp-outreach.db`) across browser refreshes and server restarts.

## Verified Cases (Dated Replay Fixtures + Deterministic Code Gates)

1. **ON.energy (`src/fixtures/on-energy.ts`)**: Vendor Master onboarding doc checks + Treasury bank callback verification preserved; CFO Andrea Petersen verified as Executive Sponsor when AP Manager is login-gated.
2. **Uber Freight (`src/fixtures/uber-freight.ts`)**: Live DocAI production coverage (>99% accuracy POD/BOL audit & touchless payments) holds the broad pitch.
3. **ON.energy · Wrong Owner**: Mismatched contact (`Marcus Vance, VP of Field Construction`) holds the draft while preserving Stage 1–3 research and lets the rep resume with Andrea Petersen.
4. **Crestline Supply Corp (`src/fixtures/crestline-conflict.ts`)**: Newer Feb 2026 official update supersedes a 2025 plan, while conflicting March 2026 sources send the run to Hold / Review.
5. **Mercury (`src/fixtures/mercury-ambiguous.ts`)**: Company disambiguation between `mercury.com` and `mercurymarine.com`.

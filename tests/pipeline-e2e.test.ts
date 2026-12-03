import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDbForTests } from "@/lib/db";
import {
  createRun,
  getRunDetail,
  listRuns,
  selectDisambiguationCandidate,
  submitContactCorrection,
  submitHoldResolution,
} from "@/lib/db/repository";
import { executeRun } from "@/lib/pipeline/runner";
import { ReplayFixtureProvider } from "@/lib/providers/replay-fixture";

let tmpDir: string;
let dbPath: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "zamp-e2e-"));
  dbPath = path.join(tmpDir, "test.db");
});

afterEach(() => {
  closeDbForTests();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("end-to-end SQLite pipeline runner", () => {
  it("Case 1: ON.energy happy path produces verified draft + preserves Treasury bank verification", async () => {
    const { run } = createRun({
      companyInput: "ON.energy",
      executionMode: "replay",
      dbPath,
    });

    await executeRun(run.id, { dbPath });
    const detail = getRunDetail(run.id, dbPath)!;

    expect(detail.run.status).toBe("completed");
    expect(detail.run.outcome).toBe("ready");
    expect(detail.run.verifiedCompany?.domain).toBe("on.energy");
    expect(detail.contacts[0].name).toBe("Andrea Petersen");
    expect(detail.contacts[0].roleType).toBe("executive_sponsor");
    expect(detail.drafts[0].verificationStatus).toBe("verified");
    expect(detail.drafts[0].body.toLowerCase()).toContain("bank");
    expect(detail.sources.some((s) => s.isDuplicate)).toBe(true);
    expect(detail.evidenceItems.some((e) => e.epistemicType === "inaccessible")).toBe(true);
  });

  it("Case 2: Uber Freight holds broad pitch due to live DocAI automation", async () => {
    const { run } = createRun({
      companyInput: "Uber Freight",
      executionMode: "replay",
      dbPath,
    });

    await executeRun(run.id, { dbPath });
    const detail = getRunDetail(run.id, dbPath)!;

    expect(detail.run.status).toBe("completed");
    expect(detail.run.outcome).toBe("held_existing_automation");
    expect(detail.drafts).toHaveLength(0);
    expect(detail.run.actionableNextStep).toBeTruthy();
  });

  it("Case 3: Wrong owner holds draft, preserves research, and resumes cleanly with Andrea Petersen", async () => {
    const { run } = createRun({
      companyInput: "ON.energy",
      contactInput: "Marcus Vance, VP of Field Construction",
      executionMode: "replay",
      dbPath,
    });

    await executeRun(run.id, { dbPath });
    const heldDetail = getRunDetail(run.id, dbPath)!;

    expect(heldDetail.run.outcome).toBe("held_contact_mismatch");
    expect(heldDetail.evidenceItems.length).toBeGreaterThan(0);
    const savedEvidenceCount = heldDetail.evidenceItems.length;

    submitContactCorrection(run.id, "Andrea Petersen, CFO", dbPath);
    await executeRun(run.id, { dbPath });

    const resumedDetail = getRunDetail(run.id, dbPath)!;
    expect(resumedDetail.run.outcome).toBe("ready");
    expect(resumedDetail.evidenceItems).toHaveLength(savedEvidenceCount);
    expect(resumedDetail.drafts).toHaveLength(1);
    expect(resumedDetail.contacts.some((c) => c.name === "Andrea Petersen" && c.fitStatus === "fit")).toBe(true);
  });

  it("Case 4: Crestline Supply marks 2025 plan superseded and holds unresolved March 2026 conflict", async () => {
    const { run } = createRun({
      companyInput: "Crestline Supply Corp",
      executionMode: "replay",
      dbPath,
    });

    await executeRun(run.id, { dbPath });
    const detail = getRunDetail(run.id, dbPath)!;

    expect(detail.run.outcome).toBe("held_unresolved_conflict");
    expect(detail.evidenceItems.some((e) => e.epistemicType === "superseded")).toBe(true);
    expect(detail.evidenceItems.some((e) => e.unresolvedConflict)).toBe(true);
    expect(detail.drafts).toHaveLength(0);
  });

  it("Disambiguation & duplicate submission protection", async () => {
    const first = createRun({
      companyInput: "Mercury",
      executionMode: "replay",
      idempotencyKey: "dup-key-1",
      dbPath,
    });
    const dup = createRun({
      companyInput: "Mercury",
      executionMode: "replay",
      idempotencyKey: "dup-key-1",
      dbPath,
    });
    expect(dup.reused).toBe(true);
    expect(dup.run.id).toBe(first.run.id);

    await executeRun(first.run.id, { dbPath });
    const paused = getRunDetail(first.run.id, dbPath)!;
    expect(paused.run.status).toBe("needs_disambiguation");
    expect(paused.run.disambiguationCandidates).toHaveLength(2);

    selectDisambiguationCandidate(first.run.id, paused.run.disambiguationCandidates[0], dbPath);
    await executeRun(first.run.id, { dbPath });
    const done = getRunDetail(first.run.id, dbPath)!;
    expect(done.run.outcome).toBe("ready");
    expect(done.run.verifiedCompany?.domain).toBe("mercury.com");

    const history = listRuns({}, dbPath);
    expect(history).toHaveLength(1);
    expect(history[0].verifiedContactName).toBe("Dan Kang");
  });

  it("Live mode fails gracefully with actionable error event when OPENAI_API_KEY is missing", async () => {
    const prevKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = " ";
    try {
      const { run } = createRun({
        companyInput: "Stripe",
        executionMode: "live",
        dbPath,
      });

      await executeRun(run.id, { dbPath });
      const detail = getRunDetail(run.id, dbPath)!;
      expect(detail.run.status).toBe("failed");
      expect(detail.run.errorMessage).toContain("OPENAI_API_KEY");
      expect(detail.events.some((e) => e.eventType === "provider_error")).toBe(true);
    } finally {
      if (prevKey !== undefined) process.env.OPENAI_API_KEY = prevKey;
    }
  });

  it("Logs provider_error against the actual active stage when Stage 4 fails", async () => {
    const base = new ReplayFixtureProvider();
    const failingProvider = {
      mode: "replay" as const,
      verifyCompany: base.verifyCompany.bind(base),
      researchTrack: base.researchTrack.bind(base),
      synthesizeOpportunities: base.synthesizeOpportunities.bind(base),
      async verifyContact(): Promise<never> {
        throw new Error("Simulated Stage 4 failure");
      },
      generateDraft: base.generateDraft.bind(base),
      verifyDraftClaims: base.verifyDraftClaims.bind(base),
    };

    const { run } = createRun({
      companyInput: "ON.energy",
      executionMode: "replay",
      dbPath,
    });

    await executeRun(run.id, { dbPath, provider: failingProvider });
    const detail = getRunDetail(run.id, dbPath)!;
    expect(detail.run.status).toBe("failed");
    expect(detail.run.currentStage).toBe("verify_contact");
    expect(detail.run.decisionSummary).toContain("verify_contact");
    const errEvent = detail.events.find((e) => e.eventType === "provider_error");
    expect(errEvent?.stage).toBe("verify_contact");
  });

  it("Resolves held_existing_automation (Uber Freight) via narrow_scope into verified draft", async () => {
    const { run } = createRun({
      companyInput: "Uber Freight",
      executionMode: "replay",
      dbPath,
    });
    await executeRun(run.id, { dbPath });
    const held = getRunDetail(run.id, dbPath)!;
    expect(held.run.outcome).toBe("held_existing_automation");

    submitHoldResolution(
      run.id,
      {
        action: "narrow_scope",
        selectedOpportunityId: held.opportunities[1]?.id ?? null,
        preferredEvidenceCode: null,
        contactOverride: null,
        note: "detention and lumper dispute evidence packets remain manual outside DocAI",
      },
      dbPath
    );
    await executeRun(run.id, { dbPath });

    const ready = getRunDetail(run.id, dbPath)!;
    expect(ready.run.status).toBe("completed");
    expect(ready.run.outcome).toBe("ready");
    expect(ready.evidenceItems.some((e) => e.code === "EV-REP")).toBe(true);
    expect(ready.drafts[0].verificationStatus).toBe("verified");
  });

  it("Resolves held_unresolved_conflict (Crestline Supply) by choosing preferred evidence", async () => {
    const { run } = createRun({
      companyInput: "Crestline Supply Corp",
      executionMode: "replay",
      dbPath,
    });
    await executeRun(run.id, { dbPath });
    const held = getRunDetail(run.id, dbPath)!;
    expect(held.run.outcome).toBe("held_unresolved_conflict");

    submitHoldResolution(
      run.id,
      {
        action: "resolve_conflict",
        selectedOpportunityId: held.opportunities[0]?.id ?? null,
        preferredEvidenceCode: "EV-4",
        contactOverride: null,
        note: "Confirmed North America 3-way matching is still manual.",
      },
      dbPath
    );
    await executeRun(run.id, { dbPath });

    const ready = getRunDetail(run.id, dbPath)!;
    expect(ready.run.outcome).toBe("ready");
    expect(ready.evidenceItems.find((e) => e.code === "EV-4")?.epistemicType).toBe("fact");
    expect(ready.evidenceItems.find((e) => e.code === "EV-3")?.epistemicType).toBe("superseded");
    expect(ready.drafts[0].verificationStatus).toBe("verified");
  });

  it("Resolves held_insufficient_evidence by adding rep workflow context", async () => {
    const { run } = createRun({
      companyInput: "Acme Widgets",
      executionMode: "replay",
      dbPath,
    });
    await executeRun(run.id, { dbPath });
    const held = getRunDetail(run.id, dbPath)!;
    expect(held.run.outcome).toBe("held_insufficient_evidence");

    submitHoldResolution(
      run.id,
      {
        action: "add_context",
        selectedOpportunityId: null,
        preferredEvidenceCode: null,
        contactOverride: "Jordan Lee, Controller",
        note: "manual W-9 vendor onboarding and NetSuite packet checks",
      },
      dbPath
    );
    await executeRun(run.id, { dbPath });

    const ready = getRunDetail(run.id, dbPath)!;
    expect(ready.run.outcome).toBe("ready");
    expect(ready.drafts[0].verificationStatus).toBe("verified");
    expect(ready.drafts[0].body).toContain("Jordan");
  });
});

import { describe, expect, it } from "vitest";
import { ON_ENERGY_FIXTURE } from "@/fixtures/on-energy";
import { UBER_FREIGHT_FIXTURE } from "@/fixtures/uber-freight";
import { CRESTLINE_CONFLICT_FIXTURE } from "@/fixtures/crestline-conflict";
import { evaluateOpportunities } from "@/lib/pipeline/eligibility";
import { buildVerifiedEvidenceItems, deduplicateSources } from "@/lib/pipeline/evidence";

describe("eligibility gates & decision logic", () => {
  it("approves ON.energy happy path with Executive Sponsor fallback", () => {
    const sources = deduplicateSources(ON_ENERGY_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(ON_ENERGY_FIXTURE.evidence, sources);
    const contacts = ON_ENERGY_FIXTURE.resolveContacts(null, "on.energy");

    const res = evaluateOpportunities({
      verifiedCompany: ON_ENERGY_FIXTURE.verifiedCompany,
      candidates: ON_ENERGY_FIXTURE.opportunities,
      evidenceItems: evidence,
      contacts,
    });

    expect(res.outcome).toBe("ready");
    expect(res.selected?.title).toContain("Vendor Verification Packet");
    expect(res.runnerUp?.runnerUpLostReason).toContain("Lost to");
  });

  it("holds Uber Freight due to live DocAI automation & missing narrow gap proof", () => {
    const sources = deduplicateSources(UBER_FREIGHT_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(UBER_FREIGHT_FIXTURE.evidence, sources);
    const contacts = UBER_FREIGHT_FIXTURE.resolveContacts(null, "uberfreight.com");

    const res = evaluateOpportunities({
      verifiedCompany: UBER_FREIGHT_FIXTURE.verifiedCompany,
      candidates: UBER_FREIGHT_FIXTURE.opportunities,
      evidenceItems: evidence,
      contacts,
    });

    expect(res.outcome).toBe("held_existing_automation");
    expect(res.selected?.eligible).toBe(false);
    expect(res.actionableNextStep).toBeTruthy();
  });

  it("holds ON.energy when requested contact is in the wrong business unit", () => {
    const sources = deduplicateSources(ON_ENERGY_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(ON_ENERGY_FIXTURE.evidence, sources);
    const contacts = ON_ENERGY_FIXTURE.resolveContacts(
      "Marcus Vance, VP of Field Construction",
      "on.energy"
    );

    const res = evaluateOpportunities({
      verifiedCompany: ON_ENERGY_FIXTURE.verifiedCompany,
      candidates: ON_ENERGY_FIXTURE.opportunities,
      evidenceItems: evidence,
      contacts,
      requestedContactInput: "Marcus Vance, VP of Field Construction",
    });

    expect(res.outcome).toBe("held_contact_mismatch");
    expect(res.actionableNextStep).toContain("Andrea Petersen");
  });

  it("holds Crestline Supply Corp for unresolved material conflict", () => {
    const sources = deduplicateSources(CRESTLINE_CONFLICT_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(CRESTLINE_CONFLICT_FIXTURE.evidence, sources);
    const contacts = CRESTLINE_CONFLICT_FIXTURE.resolveContacts(null, "crestlinesupply.com");

    const res = evaluateOpportunities({
      verifiedCompany: CRESTLINE_CONFLICT_FIXTURE.verifiedCompany,
      candidates: CRESTLINE_CONFLICT_FIXTURE.opportunities,
      evidenceItems: evidence,
      contacts,
    });

    expect(res.outcome).toBe("held_unresolved_conflict");
  });
});

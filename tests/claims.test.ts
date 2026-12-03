import { describe, expect, it } from "vitest";
import { ON_ENERGY_FIXTURE } from "@/fixtures/on-energy";
import { detectMaterialEdit, validateDraftClaimsInCode } from "@/lib/pipeline/claims";
import { buildVerifiedEvidenceItems, deduplicateSources } from "@/lib/pipeline/evidence";

describe("draft claim validation & material edit stale detection", () => {
  it("passes grounded ON.energy draft with valid EV-* and ZAMP-SRC-* IDs", () => {
    const sources = deduplicateSources(ON_ENERGY_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(ON_ENERGY_FIXTURE.evidence, sources);
    const contact = ON_ENERGY_FIXTURE.resolveContacts(null, "on.energy")[0];
    const draft = ON_ENERGY_FIXTURE.draftForContact(contact, ON_ENERGY_FIXTURE.opportunities[0]);

    const res = validateDraftClaimsInCode({ draft, evidenceItems: evidence });
    expect(res.passed).toBe(true);
    expect(res.wordCount).toBeGreaterThanOrEqual(70);
    expect(res.wordCount).toBeLessThanOrEqual(120);
  });

  it("rejects inaccessible or unknown evidence IDs", () => {
    const sources = deduplicateSources(ON_ENERGY_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(ON_ENERGY_FIXTURE.evidence, sources);
    const contact = ON_ENERGY_FIXTURE.resolveContacts(null, "on.energy")[0];
    const draft = ON_ENERGY_FIXTURE.draftForContact(contact, ON_ENERGY_FIXTURE.opportunities[0]);

    const tampered = {
      ...draft,
      claims: [
        {
          ...draft.claims[0],
          evidenceIds: ["EV-7", "ZAMP-SRC-999"],
        },
      ],
    };

    const res = validateDraftClaimsInCode({ draft: tampered, evidenceItems: evidence });
    expect(res.passed).toBe(false);
    expect(res.failures.join(" ")).toContain("inaccessible");
    expect(res.failures.join(" ")).toContain("ZAMP-SRC-999");
  });

  it("marks edited claim sentences stale on material rep edit", () => {
    const sources = deduplicateSources(ON_ENERGY_FIXTURE.sources);
    const evidence = buildVerifiedEvidenceItems(ON_ENERGY_FIXTURE.evidence, sources);
    const contact = ON_ENERGY_FIXTURE.resolveContacts(null, "on.energy")[0];
    const draft = ON_ENERGY_FIXTURE.draftForContact(contact, ON_ENERGY_FIXTURE.opportunities[0]);
    const validated = validateDraftClaimsInCode({ draft, evidenceItems: evidence });

    const editRes = detectMaterialEdit(
      {
        subject: draft.subject,
        body: draft.body,
        claims: validated.claims,
      },
      draft.subject,
      draft.body.replace("15-minute conversation", "30-minute deep dive with 40% guaranteed savings")
    );

    expect(editRes.isMaterialEdit).toBe(true);
    expect(editRes.updatedClaims.some((c) => c.stale)).toBe(true);
  });
});

import { CRESTLINE_CONFLICT_FIXTURE } from "@/fixtures/crestline-conflict";
import { MERCURY_AMBIGUOUS_FIXTURE } from "@/fixtures/mercury-ambiguous";
import { ON_ENERGY_FIXTURE, type ReplayFixtureBundle } from "@/fixtures/on-energy";
import { UBER_FREIGHT_FIXTURE } from "@/fixtures/uber-freight";

export const REPLAY_FIXTURES: ReplayFixtureBundle[] = [
  ON_ENERGY_FIXTURE,
  UBER_FREIGHT_FIXTURE,
  CRESTLINE_CONFLICT_FIXTURE,
  MERCURY_AMBIGUOUS_FIXTURE,
];

export function resolveReplayFixture(
  companyInput: string,
  fixtureKey?: string | null
): ReplayFixtureBundle | null {
  if (fixtureKey) {
    const exact = REPLAY_FIXTURES.find((f) => f.key === fixtureKey);
    if (exact) return exact;
  }
  return REPLAY_FIXTURES.find((f) => f.companyMatches(companyInput)) ?? null;
}

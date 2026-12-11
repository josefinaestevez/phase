/**
 * A solar return read against the birth chart, which is how returns are usually read (#22): the
 * birth chart itself, so the client can place the return in its houses for any house system, and
 * the aspects the return's planets make to the birth planets. Pure calculation, no I/O; callers
 * validate input first (the birth details need their timezone, as for /api/chart).
 */
import type { BirthData, CrossAspect, NatalChart, Planet, SolarReturnComparison } from "@/types";
import { computeNatalChart, findNatalAspect } from "@/lib/natal/chart";
import { comparisonOrb } from "@/lib/natal/orbs";

/**
 * Aspects from each return planet to each birth planet, with the comparison orbs, tightest first.
 * The return Sun always sits exactly on the birth Sun, by definition, so that pair is left out.
 */
export function findCrossAspects(
  returnPlanets: { planet: Planet; longitude: number }[],
  natalPlanets: { planet: Planet; longitude: number }[]
): CrossAspect[] {
  const aspects: CrossAspect[] = [];
  for (const r of returnPlanets) {
    for (const n of natalPlanets) {
      if (r.planet === "Sun" && n.planet === "Sun") continue;
      const aspect = findNatalAspect(r, n, comparisonOrb);
      if (!aspect) continue;
      aspects.push({
        id: `return-${r.planet}-${aspect.type}-natal-${n.planet}`,
        returnPlanet: r.planet,
        natalPlanet: n.planet,
        aspect,
      });
    }
  }
  return aspects.sort((x, y) => x.aspect.orb - y.aspect.orb);
}

/** The birth chart for `birthData` and the aspects `returnChart` makes to it. */
export function compareWithBirthChart(birthData: BirthData, returnChart: NatalChart): SolarReturnComparison {
  const natal = computeNatalChart(birthData);
  return { natal, aspects: findCrossAspects(returnChart.planets, natal.planets) };
}

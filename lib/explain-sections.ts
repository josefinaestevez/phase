/**
 * The "Explain this" section for each part of a reading, built from the calculated data (#23). The
 * pages and /api/explain both build sections here, so the personalised paragraph is written for
 * exactly the section the reader sees. Client-safe.
 */
import type { ExplainSection } from "@/lib/explain";
import type { ExplainTarget } from "@/lib/explanations";
import { toZodiacDegree } from "@/lib/natal/format";
import { dependsOnBirthTime } from "@/lib/readings/birth-time";
import type { ChartView, PlanetPosition, Transit } from "@/types";

/** A transit card's section. `birthTimeKnown` false marks transits to the time-sensitive bodies. */
export function transitSection(transit: Transit, birthTimeKnown?: boolean): ExplainSection {
  return {
    kind: "transit",
    transitPlanet: transit.transitPlanet,
    natalPlanet: transit.natalPlanet,
    aspect: transit.aspect.type,
    orb: transit.aspect.orb,
    intensity: transit.intensity,
    approximate: birthTimeKnown === false && dependsOnBirthTime(transit.natalPlanet),
  };
}

export function natalPositionsSection(
  transits: Transit[],
  natalPositions: PlanetPosition[],
  birthTimeKnown?: boolean
): ExplainSection {
  return {
    kind: "natalPositions",
    hasTransits: transits.length > 0,
    approximate: birthTimeKnown === false && natalPositions.some((p) => dependsOnBirthTime(p.planet)),
  };
}

/** Whether a chart result involving these bodies is approximate: no birth time, and it depends on it. */
export const chartApproximate = (chart: ChartView, ...bodies: string[]) =>
  !chart.birthTimeKnown && dependsOnBirthTime(...bodies);

/** A birth chart section, or undefined when the chart doesn't have it (no planet, no houses). */
export function chartSection(chart: ChartView, target: ExplainTarget): ExplainSection | undefined {
  switch (target.kind) {
    case "wheel":
      return { kind: "wheel", hasHouses: Boolean(chart.houses), approximate: !chart.birthTimeKnown };
    case "planet": {
      const planet = chart.planets.find((p) => p.planet === target.planet);
      if (!planet) return undefined;
      return {
        kind: "planet",
        planet: planet.planet,
        sign: toZodiacDegree(planet.longitude).sign,
        house: planet.house,
        retrograde: planet.retrograde,
        approximate: chartApproximate(chart, planet.planet),
      };
    }
    case "nodes": {
      const { north, south } = chart.nodes;
      return {
        kind: "nodes",
        north: { sign: toZodiacDegree(north.longitude).sign, house: north.house },
        south: { sign: toZodiacDegree(south.longitude).sign, house: south.house },
        nodeType: chart.nodeType,
      };
    }
    case "angles":
      return (
        chart.angles && {
          kind: "angles",
          ascendant: toZodiacDegree(chart.angles.ascendant).sign,
          midheaven: toZodiacDegree(chart.angles.midheaven).sign,
        }
      );
    case "houses":
      return chart.houses && { kind: "houses", system: chart.houses.system };
    case "aspects":
      return {
        kind: "aspects",
        count: chart.aspects.length + chart.nodes.contacts.length,
        approximate:
          chart.aspects.some(({ planetA, planetB }) => chartApproximate(chart, planetA, planetB)) ||
          chart.nodes.contacts.some(({ planet }) => chartApproximate(chart, planet)),
      };
    default:
      return undefined;
  }
}

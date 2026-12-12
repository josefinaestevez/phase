/**
 * Synastry as shown for the reader's settings: both charts for the same house system, each person's
 * planets placed in the other's houses (when that chart has houses), the aspects grouped by theme and the
 * strongest of them ranked as key contacts (#197).
 * Dependency-free, like lib/natal/view.ts, so it runs in the browser (settings switch instantly) and
 * on the server (the summary prompt).
 */
import type { ChartSettings, ChartView, Planet, SynastryAspect, SynastryReading, SynastryTheme } from "@/types";
import { houseOf } from "@/lib/natal/angles";
import { aspectWeight, isGenerational } from "@/lib/natal/aspect-weight";
import { comparisonOrb } from "@/lib/natal/orbs";
import { dependsOnBirthTime } from "@/lib/natal/time-sensitive";
import { chartView } from "@/lib/natal/view";

/** The order the page lists the themes in. Here rather than in lib/synastry.ts, which the browser can't load. */
export const SYNASTRY_THEMES: readonly SynastryTheme[] = ["attraction", "communication", "support", "friction"];

/** How many contacts the Key contacts panel shows, at most. */
export const KEY_CONTACTS = 5;

/**
 * How strong a contact is, for ranking: its weight (lib/natal/aspect-weight.ts) with the comparison orbs
 * it was found with. A contact that depends on a birth time that wasn't given (the Moon without one)
 * counts half. Contacts between two outer planets, which a generation shares, score 0.
 */
export function contactScore({ planetA, planetB, aspect }: SynastryAspect, chartA: ChartView, chartB: ChartView) {
  if (isGenerational(planetA, planetB)) return 0;
  const approximate =
    (!chartA.birthTimeKnown && dependsOnBirthTime(planetA)) || (!chartB.birthTimeKnown && dependsOnBirthTime(planetB));
  return aspectWeight(planetA, planetB, aspect, comparisonOrb) * (approximate ? 0.5 : 1);
}

/** The strongest contacts, strongest first (tightest first on a tie), leaving out generational ones. */
export function keyContacts(aspects: SynastryAspect[], chartA: ChartView, chartB: ChartView, count = KEY_CONTACTS) {
  return aspects
    .map((aspect) => ({ aspect, score: contactScore(aspect, chartA, chartB) }))
    .filter(({ score }) => score > 0)
    .sort((x, y) => y.score - x.score || x.aspect.aspect.orb - y.aspect.aspect.orb)
    .slice(0, count)
    .map(({ aspect }) => aspect);
}

export interface SynastryOverlay {
  a: ChartView;
  b: ChartView;
  /** The first person's planets in the second person's houses: the second chart needs its houses. */
  aInB?: { planet: Planet; house: number }[];
  /** The second person's planets in the first person's houses. */
  bInA?: { planet: Planet; house: number }[];
  /** Tightest first. */
  aspects: SynastryAspect[];
  /** The strongest contacts (keyContacts), strongest first: at most KEY_CONTACTS. */
  keyContacts: SynastryAspect[];
  /** Each theme with its aspects, tightest first; themes without aspects are left out. */
  themes: { theme: SynastryTheme; aspects: SynastryAspect[] }[];
}

function inHouses(planets: ChartView["planets"], other: ChartView) {
  const cusps = other.houses?.cusps;
  return cusps && planets.map(({ planet, longitude }) => ({ planet, house: houseOf(longitude, cusps) }));
}

export function synastryOverlay(reading: SynastryReading, settings: ChartSettings): SynastryOverlay {
  const a = chartView(reading.a, settings);
  const b = chartView(reading.b, settings);
  const aInB = inHouses(a.planets, b);
  const bInA = inHouses(b.planets, a);
  return {
    a,
    b,
    ...(aInB && { aInB }),
    ...(bInA && { bInA }),
    aspects: reading.aspects,
    keyContacts: keyContacts(reading.aspects, a, b),
    themes: SYNASTRY_THEMES.map((theme) => ({
      theme,
      aspects: reading.aspects.filter((aspect) => aspect.theme === theme),
    })).filter(({ aspects }) => aspects.length > 0),
  };
}

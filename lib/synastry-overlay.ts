/**
 * Synastry as shown for the reader's settings: both charts for the same house system, each person's
 * planets placed in the other's houses (when that chart has houses), the aspects grouped by theme and the
 * strongest of them, with the planets on the other's angles, ranked as key contacts (#197, #198).
 * Dependency-free, like lib/natal/view.ts, so it runs in the browser (settings switch instantly) and
 * on the server (the summary prompt).
 */
import type {
  ChartSettings,
  ChartView,
  Planet,
  SynastryAngleContact,
  SynastryAspect,
  SynastryReading,
  SynastryTheme,
} from "@/types";
import { findAngleContacts } from "@/lib/natal/angle-contacts";
import { chartBalance, combineBalances, type Balance } from "@/lib/natal/balance";
import { houseOf } from "@/lib/natal/angles";
import { angleContactWeight, aspectWeight, isGenerational } from "@/lib/natal/aspect-weight";
import { comparisonOrb } from "@/lib/natal/orbs";
import { dependsOnBirthTime } from "@/lib/natal/time-sensitive";
import { chartView } from "@/lib/natal/view";

/** The order the page lists the themes in. Here rather than in lib/synastry.ts, which the browser can't load. */
export const SYNASTRY_THEMES: readonly SynastryTheme[] = ["attraction", "communication", "support", "friction"];

/** How many contacts the Key contacts panel shows, at most. */
export const KEY_CONTACTS = 5;

/** A contact the Key contacts panel can show: an aspect between two planets, or a planet on an angle. */
export type KeyContact = SynastryAspect | SynastryAngleContact;

export const isAngleContact = (contact: KeyContact): contact is SynastryAngleContact => "angle" in contact;

/** Orb for a planet on an angle: as for a conjunction between two charts. */
const angleOrb = (planet: Planet) => comparisonOrb("conjunction", planet, planet);

/** The houses a planet of the other person's in is read as touching the bond most directly. */
export const RELATIONSHIP_HOUSES: readonly number[] = [1, 5, 7, 8];

/** How many of the other person's planets make a house a focus. */
export const FOCUS_HOUSE = 3;

/**
 * How strong a contact is, for ranking: its weight (lib/natal/aspect-weight.ts) with the comparison orbs
 * it was found with. A contact that depends on a birth time that wasn't given (the Moon without one)
 * counts half. Contacts between two outer planets, which a generation shares, score 0.
 */
export function contactScore(contact: KeyContact, chartA: ChartView, chartB: ChartView) {
  const untimedMoon = (chart: ChartView, planet: Planet) => !chart.birthTimeKnown && dependsOnBirthTime(planet);
  if (isAngleContact(contact)) {
    const { planet, aspect, owner } = contact;
    const approximate = untimedMoon(owner === "a" ? chartA : chartB, planet);
    return angleContactWeight(planet, aspect, angleOrb(planet)) * (approximate ? 0.5 : 1);
  }
  const { planetA, planetB, aspect } = contact;
  if (isGenerational(planetA, planetB)) return 0;
  const approximate = untimedMoon(chartA, planetA) || untimedMoon(chartB, planetB);
  return aspectWeight(planetA, planetB, aspect, comparisonOrb) * (approximate ? 0.5 : 1);
}

/** The strongest contacts, strongest first (tightest first on a tie), leaving out generational ones. */
export function keyContacts(contacts: KeyContact[], chartA: ChartView, chartB: ChartView, count = KEY_CONTACTS) {
  return contacts
    .map((contact) => ({ contact, score: contactScore(contact, chartA, chartB) }))
    .filter(({ score }) => score > 0)
    .sort((x, y) => y.score - x.score || x.contact.aspect.orb - y.contact.aspect.orb)
    .slice(0, count)
    .map(({ contact }) => contact);
}

/** One person's planets on the other's angles, or undefined when that chart has none (no birth time). */
function onAngles(owner: "a" | "b", from: ChartView, to: ChartView): SynastryAngleContact[] | undefined {
  return (
    to.angles &&
    findAngleContacts(from.planets, to.angles, angleOrb).map(({ planet, angle, aspect }) => ({
      id: `${owner}-${planet}-${aspect.type}-${owner === "a" ? "b" : "a"}-${angle}`,
      owner,
      planet,
      angle,
      aspect,
    }))
  );
}

/**
 * Houses that get FOCUS_HOUSE or more of the other person's planets, and the relationship houses that
 * get any, in house order.
 */
export function emphasizedHouses(placed: { planet: Planet; house: number }[]) {
  const counts = new Map<number, number>();
  for (const { house } of placed) counts.set(house, (counts.get(house) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([x], [y]) => x - y)
    .map(([house, count]) => ({
      house,
      focus: count >= FOCUS_HOUSE,
      relationship: RELATIONSHIP_HOUSES.includes(house),
    }))
    .filter(({ focus, relationship }) => focus || relationship);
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
  /** The first person's planets on the second person's angles: the second chart needs a birth time. */
  aOnB?: SynastryAngleContact[];
  /** The second person's planets on the first person's angles. */
  bOnA?: SynastryAngleContact[];
  /** The strongest contacts (keyContacts), aspects and angle contacts, strongest first: at most KEY_CONTACTS. */
  keyContacts: KeyContact[];
  /** Each person's element and modality balance (lib/natal/balance.ts), and the two together (#199). */
  balance: { a: Balance; b: Balance; together: Balance };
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
  const aOnB = onAngles("a", a, b);
  const bOnA = onAngles("b", b, a);
  const balanceA = chartBalance(a);
  const balanceB = chartBalance(b);
  return {
    a,
    b,
    ...(aInB && { aInB }),
    ...(bInA && { bInA }),
    ...(aOnB && { aOnB }),
    ...(bOnA && { bOnA }),
    aspects: reading.aspects,
    balance: { a: balanceA, b: balanceB, together: combineBalances(balanceA, balanceB) },
    keyContacts: keyContacts([...reading.aspects, ...(aOnB ?? []), ...(bOnA ?? [])], a, b),
    themes: SYNASTRY_THEMES.map((theme) => ({
      theme,
      aspects: reading.aspects.filter((aspect) => aspect.theme === theme),
    })).filter(({ aspects }) => aspects.length > 0),
  };
}

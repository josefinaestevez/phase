/**
 * How a chart's weight falls across the four elements and three modalities (#199, #203): the Sun, Moon
 * and Ascendant count 2 (the Ascendant only with a birth time), the other planets 1. Dependency-free,
 * so it runs in the browser from a ChartView and saved readings get it too.
 */
import type { ChartView, Planet, ZodiacSign } from "@/types";
import { toZodiacDegree } from "@/lib/natal/format";
import { ZODIAC_SIGNS } from "@/lib/zodiac";

export type Element = "fire" | "earth" | "air" | "water";
export type Modality = "cardinal" | "fixed" | "mutable";

export const ELEMENTS: readonly Element[] = ["fire", "earth", "air", "water"];
export const MODALITIES: readonly Modality[] = ["cardinal", "fixed", "mutable"];

/** Aries is fire, Taurus earth… repeating every four signs; Aries cardinal, Taurus fixed… every three. */
export const signElement = (sign: ZodiacSign): Element => ELEMENTS[ZODIAC_SIGNS.indexOf(sign) % 4];
export const signModality = (sign: ZodiacSign): Modality => MODALITIES[ZODIAC_SIGNS.indexOf(sign) % 3];

/** The sign as the page shows it: toZodiacDegree rounds to the arcminute first. */
const signAt = (longitude: number): ZodiacSign => toZodiacDegree(longitude).sign;

/** What each body counts for. */
export const BALANCE_WEIGHTS = { luminary: 2, ascendant: 2, planet: 1 } as const;

const weightOf = (planet: Planet) =>
  planet === "Sun" || planet === "Moon" ? BALANCE_WEIGHTS.luminary : BALANCE_WEIGHTS.planet;

export interface Balance {
  elements: Record<Element, number>;
  modalities: Record<Modality, number>;
  /** Everything counted: 12 without the Ascendant, 14 with it. */
  total: number;
}

const empty = (): Balance => ({
  elements: { fire: 0, earth: 0, air: 0, water: 0 },
  modalities: { cardinal: 0, fixed: 0, mutable: 0 },
  total: 0,
});

export function chartBalance(chart: ChartView): Balance {
  const balance = empty();
  const add = (sign: ZodiacSign, weight: number) => {
    balance.elements[signElement(sign)] += weight;
    balance.modalities[signModality(sign)] += weight;
    balance.total += weight;
  };
  for (const { planet, longitude } of chart.planets) add(signAt(longitude), weightOf(planet));
  if (chart.birthTimeKnown && chart.angles) add(signAt(chart.angles.ascendant), BALANCE_WEIGHTS.ascendant);
  return balance;
}

/** Two balances added together, as for the two people in a synastry. */
export function combineBalances(a: Balance, b: Balance): Balance {
  const sum = empty();
  for (const element of ELEMENTS) sum.elements[element] = a.elements[element] + b.elements[element];
  for (const modality of MODALITIES) sum.modalities[modality] = a.modalities[modality] + b.modalities[modality];
  sum.total = a.total + b.total;
  return sum;
}

/** The keys with the highest count (more than one on a tie), in the given order. */
export function dominant<K extends string>(counts: Record<K, number>, order: readonly K[]): K[] {
  const max = Math.max(...order.map((key) => counts[key]));
  return max > 0 ? order.filter((key) => counts[key] === max) : [];
}

/** The keys with nothing in them, in the given order. */
export const missing = <K extends string>(counts: Record<K, number>, order: readonly K[]): K[] =>
  order.filter((key) => counts[key] === 0);

/** A share of the total at or above which an element is plenty, and at or below which it is little. */
export const PLENTY_SHARE = 0.35;
export const LITTLE_SHARE = 0.1;

/**
 * Elements one chart has plenty of and the other little of: what one person brings that the other has
 * less of. Shares of each chart's own total, so a chart with an Ascendant compares fairly with one without.
 */
export function complementaryElements(a: Balance, b: Balance): { element: Element; plenty: "a" | "b" }[] {
  const share = (balance: Balance, element: Element) => balance.elements[element] / balance.total;
  return ELEMENTS.flatMap((element): { element: Element; plenty: "a" | "b" }[] => {
    if (share(a, element) >= PLENTY_SHARE && share(b, element) <= LITTLE_SHARE) return [{ element, plenty: "a" }];
    if (share(b, element) >= PLENTY_SHARE && share(a, element) <= LITTLE_SHARE) return [{ element, plenty: "b" }];
    return [];
  });
}

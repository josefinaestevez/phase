/**
 * Synastry as shown for the reader's settings: both charts for the same house system, each person's
 * planets placed in the other's houses (when that chart has houses), and the aspects grouped by theme.
 * Dependency-free, like lib/natal/view.ts, so it runs in the browser (settings switch instantly) and
 * on the server (the summary prompt).
 */
import type { ChartSettings, ChartView, Planet, SynastryAspect, SynastryReading, SynastryTheme } from "@/types";
import { houseOf } from "@/lib/natal/angles";
import { chartView } from "@/lib/natal/view";

/** The order the page lists the themes in. Here rather than in lib/synastry.ts, which the browser can't load. */
export const SYNASTRY_THEMES: readonly SynastryTheme[] = ["attraction", "communication", "support", "friction"];

export interface SynastryOverlay {
  a: ChartView;
  b: ChartView;
  /** The first person's planets in the second person's houses: the second chart needs its houses. */
  aInB?: { planet: Planet; house: number }[];
  /** The second person's planets in the first person's houses. */
  bInA?: { planet: Planet; house: number }[];
  /** Tightest first. */
  aspects: SynastryAspect[];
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
    themes: SYNASTRY_THEMES.map((theme) => ({
      theme,
      aspects: reading.aspects.filter((aspect) => aspect.theme === theme),
    })).filter(({ aspects }) => aspects.length > 0),
  };
}

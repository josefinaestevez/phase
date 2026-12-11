/**
 * The solar return against the birth chart as shown for the reader's settings: where the return's
 * angles and planets fall in the birth chart's houses, and which of the return's own houses holds
 * its Sun. Dependency-free, like lib/natal/view.ts, so it runs in the browser (settings switch
 * instantly) and on the server (the summary prompt).
 */
import type { ChartSettings, ChartView, CrossAspect, Planet, SolarReturnComparison } from "@/types";
import { houseOf } from "@/lib/natal/angles";
import { chartView } from "@/lib/natal/view";

export interface ReturnOverlay {
  /** The birth chart for the same settings. */
  natal: ChartView;
  /**
   * The house the return Sun falls in within the return chart, read as the year's focus. (In the
   * birth chart's houses it would always be the birth Sun's house: the return Sun is at the same degree.)
   */
  focusHouse?: number;
  /** The birth chart houses of the return's Ascendant and Midheaven: both charts need their angles. */
  anglesInNatal?: { ascendant: number; midheaven: number };
  /** The birth chart house of each return planet: the birth chart needs its houses. */
  planetsInNatal?: { planet: Planet; house: number }[];
  aspects: CrossAspect[];
}

export function returnOverlay(
  returnChart: ChartView,
  comparison: SolarReturnComparison,
  settings: ChartSettings
): ReturnOverlay {
  const natal = chartView(comparison.natal, settings);
  const cusps = natal.houses?.cusps;
  const focusHouse = returnChart.planets.find((p) => p.planet === "Sun")?.house;
  return {
    natal,
    ...(focusHouse && { focusHouse }),
    ...(cusps &&
      returnChart.angles && {
        anglesInNatal: {
          ascendant: houseOf(returnChart.angles.ascendant, cusps),
          midheaven: houseOf(returnChart.angles.midheaven, cusps),
        },
      }),
    ...(cusps && {
      planetsInNatal: returnChart.planets.map(({ planet, longitude }) => ({
        planet,
        house: houseOf(longitude, cusps),
      })),
    }),
    aspects: comparison.aspects,
  };
}

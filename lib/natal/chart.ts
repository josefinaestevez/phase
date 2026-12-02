/**
 * Natal chart (carta natal): planets Sun–Pluto with sign, degree, retrograde
 * flag and house; Ascendant, Midheaven and house cusps; aspects between the
 * natal planets. Pure calculation, no I/O; callers validate input first.
 *
 * Planet longitudes come from the same function the transits use (apparent
 * geocentric, true ecliptic and equinox of date), and the birth moment from
 * the same local time → UTC conversion, so both views agree.
 */
import type { BirthData, NatalAspect, NatalChart, NatalPlanet, Planet } from "@/types";
import {
  PLANET_TO_BODY,
  TRANSIT_PLANETS,
  buildBirthDate,
  findAspect,
  getEclipticLongitude,
  longitudeToPosition,
} from "@/lib/transits/ephemeris-provider";
import { computeAnglesAndHouses, houseOf } from "./houses";

/** Every body in the chart, Sun to Pluto. */
export const CHART_PLANETS: Planet[] = TRANSIT_PLANETS;

const RETROGRADE_STEP_MS = 6 * 3_600_000;

/**
 * True when the planet's longitude is decreasing at `date`, i.e. it appears
 * to move backwards through the zodiac. The Sun and Moon never do.
 */
export function isRetrograde(planet: Planet, date: Date): boolean {
  if (planet === "Sun" || planet === "Moon") return false;
  const body = PLANET_TO_BODY[planet];
  const before = getEclipticLongitude(body, new Date(date.getTime() - RETROGRADE_STEP_MS));
  const after = getEclipticLongitude(body, new Date(date.getTime() + RETROGRADE_STEP_MS));
  let motion = after - before;
  if (motion > 180) motion -= 360;
  if (motion < -180) motion += 360;
  return motion < 0;
}

/**
 * Major aspects between natal planets, using the transit orbs (8°, 6° for
 * sextiles) so both views speak the same language. Tightest first.
 */
export function findNatalAspects(planets: { planet: Planet; longitude: number }[]): NatalAspect[] {
  const aspects: NatalAspect[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const a = planets[i];
      const b = planets[j];
      const aspect = findAspect(a.longitude, b.longitude);
      if (!aspect) continue;
      aspects.push({
        id: `${a.planet}-${aspect.type}-${b.planet}`,
        planetA: a.planet,
        planetB: b.planet,
        aspect,
      });
    }
  }
  return aspects.sort((x, y) => x.aspect.orb - y.aspect.orb);
}

/**
 * Casts the natal chart. Angles and houses need both the birth time and the
 * birthplace timezone and coordinates; without them only planets and aspects
 * are returned (planets for local noon, as in the transits view).
 */
export function computeNatalChart(birthData: BirthData): NatalChart {
  const birthMoment = buildBirthDate(birthData);
  const { lat, lon, timezone, birthTime } = birthData;
  const frame =
    birthTime && timezone != null && lat != null && lon != null
      ? computeAnglesAndHouses(birthMoment, lat, lon)
      : null;

  const planets: NatalPlanet[] = CHART_PLANETS.map((planet) => {
    const longitude = getEclipticLongitude(PLANET_TO_BODY[planet], birthMoment);
    return {
      ...longitudeToPosition(planet, longitude),
      retrograde: isRetrograde(planet, birthMoment),
      ...(frame && { house: houseOf(longitude, frame.houses.cusps) }),
    };
  });

  return {
    planets,
    aspects: findNatalAspects(planets),
    ...(frame && {
      angles: { ascendant: frame.ascendant, midheaven: frame.midheaven },
      houses: frame.houses,
    }),
    birthTimeKnown: Boolean(birthTime),
    calculatedFor: birthMoment.toISOString(),
  };
}

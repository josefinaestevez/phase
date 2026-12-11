/**
 * Natal chart (carta natal): planets Sun–Pluto with sign, degree, retrograde
 * flag and house; Ascendant, Midheaven and house cusps; aspects between the
 * natal planets. Pure calculation, no I/O; callers validate input first.
 *
 * Planet longitudes come from the same function the transits use (apparent
 * geocentric, true ecliptic and equinox of date), and the birth moment from
 * the same local time → UTC conversion, so both views agree.
 */
import type {
  AspectType,
  BirthData,
  LunarNode,
  NodeLongitudes,
  NodeType,
  NatalAspect,
  NatalChart,
  NatalPlanet,
  NodeContact,
  Planet,
} from "@/types";
import {
  PLANET_TO_BODY,
  TRANSIT_PLANETS,
  buildBirthDate,
  getAngularDifference,
  getEclipticLongitude,
  longitudeToPosition,
} from "@/lib/transits/ephemeris-provider";
import { computeAnglesAndHouses, normalizeDegrees } from "./houses";
import { northNode } from "./nodes";
import { NATAL_ASPECT_ANGLES, NODE_ORB, natalOrb } from "./orbs";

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
 * The aspect between two planets, or null: with the birth chart orbs by default, or others (a
 * solar return against the birth chart uses tighter ones, see lib/natal/orbs.ts).
 */
export function findNatalAspect(
  a: { planet: Planet; longitude: number },
  b: { planet: Planet; longitude: number },
  orbFor: (type: AspectType, a: Planet, b: Planet) => number = natalOrb
) {
  const diff = getAngularDifference(a.longitude, b.longitude);
  for (const [type, angle] of Object.entries(NATAL_ASPECT_ANGLES) as [AspectType, number][]) {
    const orb = Math.abs(diff - angle);
    if (orb <= orbFor(type, a.planet, b.planet)) {
      return { type, orb: Math.round(orb * 10) / 10 };
    }
  }
  return null;
}

/**
 * Major aspects between natal planets (see lib/natal/orbs.ts: 10° with the
 * Sun or Moon, 7° for their sextiles, otherwise 8° and 6°). Tightest first.
 */
export function findNatalAspects(planets: { planet: Planet; longitude: number }[]): NatalAspect[] {
  const aspects: NatalAspect[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const a = planets[i];
      const b = planets[j];
      const aspect = findNatalAspect(a, b);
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

/** Planets within NODE_ORB of either node, tightest first. */
export function findNodeContacts(planets: { planet: Planet; longitude: number }[], north: number): NodeContact[] {
  const nodes: [LunarNode, number][] = [
    ["North Node", north],
    ["South Node", normalizeDegrees(north + 180)],
  ];
  const contacts: NodeContact[] = [];
  for (const { planet, longitude } of planets) {
    for (const [node, nodeLongitude] of nodes) {
      const diff = Math.abs(longitude - nodeLongitude) % 360;
      const orb = Math.min(diff, 360 - diff);
      if (orb <= NODE_ORB) {
        contacts.push({
          id: `${planet}-conjunction-${node}`,
          planet,
          node,
          orb: Math.round(orb * 10) / 10,
        });
      }
    }
  }
  return contacts.sort((a, b) => a.orb - b.orb);
}

function nodeLongitudes(type: NodeType, date: Date, planets: { planet: Planet; longitude: number }[]): NodeLongitudes {
  const north = northNode(date, type);
  return {
    north,
    south: normalizeDegrees(north + 180),
    contacts: findNodeContacts(planets, north),
  };
}

/**
 * Casts a chart for a moment: planets, nodes and aspects always, and angles and houses when a
 * place is given. The natal chart and the solar return (lib/solar-return.ts) are both cast
 * this way, so the two agree.
 */
export function castChart(moment: Date, place: { lat: number; lon: number } | null, timeKnown: boolean): NatalChart {
  const frame = place ? computeAnglesAndHouses(moment, place.lat, place.lon) : null;

  const planets: NatalPlanet[] = CHART_PLANETS.map((planet) => ({
    ...longitudeToPosition(planet, getEclipticLongitude(PLANET_TO_BODY[planet], moment)),
    retrograde: isRetrograde(planet, moment),
  }));

  return {
    planets,
    aspects: findNatalAspects(planets),
    nodes: {
      true: nodeLongitudes("true", moment, planets),
      mean: nodeLongitudes("mean", moment, planets),
    },
    ...(frame && {
      angles: { ascendant: frame.ascendant, midheaven: frame.midheaven },
      houses: frame.houses,
    }),
    birthTimeKnown: timeKnown,
    calculatedFor: moment.toISOString(),
  };
}

/**
 * Casts the natal chart with every house system and both node conventions,
 * so the client can switch settings without another request (see
 * lib/natal/view.ts). Angles and houses need both the birth time and the
 * birthplace timezone and coordinates; without them only planets, nodes and
 * aspects are returned (planets for local noon, as in the transits view).
 */
export function computeNatalChart(birthData: BirthData): NatalChart {
  const { lat, lon, timezone, birthTime } = birthData;
  const hasPlace = birthTime && timezone != null && lat != null && lon != null;
  return castChart(buildBirthDate(birthData), hasPlace ? { lat, lon } : null, Boolean(birthTime));
}

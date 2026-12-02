/**
 * Angles (Ascendant, Midheaven) and house cusps.
 *
 * Pure spherical astronomy on top of astronomy-engine's apparent sidereal time
 * and true obliquity, so the frame matches the planet longitudes (apparent,
 * true ecliptic and equinox of date). All angles are in degrees.
 */
import * as Astronomy from "astronomy-engine";
import type { HouseSystem, NatalHouses } from "@/types";
import { forwardArc, houseOf, normalizeDegrees } from "./angles";
import { HOUSE_SYSTEM_IDS } from "./view";

export { forwardArc, houseOf, normalizeDegrees };

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
const tan = (deg: number) => Math.tan(deg * RAD);

/** True obliquity of the ecliptic (mean obliquity plus nutation) at `date`. */
export function trueObliquity(date: Date): number {
  return Astronomy.e_tilt(Astronomy.MakeTime(date)).tobl;
}

/**
 * Right ascension of the meridian (RAMC): local apparent sidereal time in
 * degrees, i.e. Greenwich apparent sidereal time plus east longitude.
 */
export function ramc(date: Date, longitude: number): number {
  return normalizeDegrees(Astronomy.SiderealTime(date) * 15 + longitude);
}

/** Midheaven: the ecliptic degree culminating on the local meridian. */
export function midheaven(ramcDeg: number, obliquity: number): number {
  return normalizeDegrees(Math.atan2(sin(ramcDeg), cos(ramcDeg) * cos(obliquity)) / RAD);
}

/**
 * The ecliptic degree on the eastern horizon of a sphere with pole height
 * `poleHeight`, when the meridian's right ascension is `ramcDeg`. With the
 * birthplace latitude this is the Ascendant; Koch and Regiomontanus reuse it
 * with shifted RAMC and pole heights.
 */
function risingPoint(ramcDeg: number, obliquity: number, poleHeight: number): number {
  return normalizeDegrees(
    Math.atan2(
      cos(ramcDeg),
      -(sin(ramcDeg) * cos(obliquity) + tan(poleHeight) * sin(obliquity))
    ) / RAD
  );
}

/** `x`, or its opposite point, whichever lies on the forward arc from `from` to `to`. */
function intoArc(x: number, from: number, to: number): number {
  return forwardArc(from, x) <= forwardArc(from, to) ? x : normalizeDegrees(x + 180);
}

/**
 * Ascendant: the ecliptic degree on the eastern horizon.
 *
 * Beyond the polar circles that intersection can fall more than 180° ahead of
 * the Midheaven, which would put the quadrants out of order. Like Swiss
 * Ephemeris (and so astro.com), we then use the opposite point, keeping the
 * Ascendant within the half of the zodiac that follows the Midheaven.
 */
export function ascendant(ramcDeg: number, obliquity: number, latitude: number): number {
  const mc = midheaven(ramcDeg, obliquity);
  return intoArc(risingPoint(ramcDeg, obliquity, latitude), mc, normalizeDegrees(mc + 180));
}

/** Ecliptic longitude of the ecliptic point with right ascension `ra`. */
function raToLongitude(ra: number, obliquity: number): number {
  return normalizeDegrees(Math.atan2(sin(ra), cos(ra) * cos(obliquity)) / RAD);
}

const MAX_ITERATIONS = 100;
const CONVERGENCE_DEG = 1e-9;

/**
 * One intermediate Placidus cusp by the iterative semi-arc method.
 *
 * Placidus divides the time each ecliptic degree takes to travel from the
 * meridian to the horizon (its semi-arc) into thirds:
 * - cusps 11 and 12 lie 1/3 and 2/3 of the diurnal semi-arc east of the MC,
 * - cusps 3 and 2 lie 1/3 and 2/3 of the nocturnal semi-arc west of the IC.
 * The semi-arc depends on the cusp's own declination, so the position is
 * refined until it stops moving. Returns null when the semi-arc is undefined
 * (the degree never rises or sets) or the iteration does not converge.
 */
function placidusCusp(
  ramcDeg: number,
  obliquity: number,
  latitude: number,
  fraction: number,
  belowHorizon: boolean
): number | null {
  const target = (semiArc: number) =>
    belowHorizon ? ramcDeg + 180 - fraction * (180 - semiArc) : ramcDeg + fraction * semiArc;

  let longitude = raToLongitude(target(90), obliquity);
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const declination = Math.asin(sin(obliquity) * sin(longitude)) / RAD;
    const cosSemiArc = -tan(latitude) * tan(declination);
    if (!Number.isFinite(cosSemiArc) || Math.abs(cosSemiArc) > 1) return null;
    const diurnalSemiArc = Math.acos(cosSemiArc) / RAD;
    const next = raToLongitude(target(diurnalSemiArc), obliquity);
    const moved = Math.min(forwardArc(longitude, next), forwardArc(next, longitude));
    longitude = next;
    if (moved < CONVERGENCE_DEG) return longitude;
  }
  return null;
}

/**
 * Placidus cusps (cusps[0] = 1st house), or null where Placidus is undefined.
 *
 * Beyond the polar circles (|latitude| ≥ 90° − obliquity, about 66.6°) some
 * ecliptic degrees never rise or set, so their semi-arcs (and with them the
 * system) are undefined; Swiss Ephemeris gives up there too. Independently of
 * that cutoff, any cusp whose iteration fails or a result whose cusps are not
 * in zodiacal order is treated as a failure.
 */
export function placidusCusps(
  ramcDeg: number,
  obliquity: number,
  latitude: number
): number[] | null {
  if (Math.abs(latitude) >= 90 - obliquity) return null;

  const mc = midheaven(ramcDeg, obliquity);
  const asc = ascendant(ramcDeg, obliquity, latitude);
  const c11 = placidusCusp(ramcDeg, obliquity, latitude, 1 / 3, false);
  const c12 = placidusCusp(ramcDeg, obliquity, latitude, 2 / 3, false);
  const c2 = placidusCusp(ramcDeg, obliquity, latitude, 2 / 3, true);
  const c3 = placidusCusp(ramcDeg, obliquity, latitude, 1 / 3, true);
  if (c11 == null || c12 == null || c2 == null || c3 == null) return null;
  return quadrantCusps(mc, c11, c12, asc, c2, c3);
}

/**
 * Twelve cusps from the eastern half (MC, 11, 12, ASC, 2, 3), the western half
 * being its mirror image. Returns null unless MC → 11 → 12 → ASC → 2 → 3 → IC
 * runs forward without overshooting: every step positive and together exactly
 * the half circle from MC to IC (an out-of-order cusp adds 360°).
 */
function quadrantCusps(
  mc: number, c11: number, c12: number, asc: number, c2: number, c3: number
): number[] | null {
  const ic = normalizeDegrees(mc + 180);
  const easternHalf = [mc, c11, c12, asc, c2, c3, ic];
  let covered = 0;
  for (let i = 1; i < easternHalf.length; i++) {
    const step = forwardArc(easternHalf[i - 1], easternHalf[i]);
    if (step <= 0 || !Number.isFinite(step)) return null;
    covered += step;
  }
  if (Math.abs(covered - 180) > 1e-6) return null;

  const opposite = (deg: number) => normalizeDegrees(deg + 180);
  return [
    asc, c2, c3, ic,
    opposite(c11), opposite(c12), opposite(asc), opposite(c2),
    opposite(c3), mc, c11, c12,
  ];
}

/**
 * Koch (birthplace, "GOH") cusps, or null where they are undefined.
 *
 * Koch trisects the Midheaven degree's own diurnal and nocturnal semi-arcs in
 * time (oblique ascension) and takes, for each third, the ecliptic degree
 * rising on the birthplace horizon at that moment. Like Placidus it breaks
 * down beyond the polar circles, where the MC degree may never rise.
 */
export function kochCusps(ramcDeg: number, obliquity: number, latitude: number): number[] | null {
  if (Math.abs(latitude) >= 90 - obliquity) return null;
  const mc = midheaven(ramcDeg, obliquity);
  const asc = ascendant(ramcDeg, obliquity, latitude);
  const declination = Math.asin(sin(obliquity) * sin(mc)) / RAD;
  const sinAd = tan(latitude) * tan(declination);
  if (!Number.isFinite(sinAd) || Math.abs(sinAd) > 1) return null;
  // A third of the MC degree's ascensional difference; the four intermediate
  // cusps rise 30°, 60°, 120° and 150° of oblique ascension after the MC,
  // corrected by two, one, one and two thirds of it (same form as Swiss Ephemeris).
  const ad3 = Math.asin(sinAd) / RAD / 3;
  const ic = normalizeDegrees(mc + 180);
  const rising = (offset: number) => risingPoint(ramcDeg + offset - 90, obliquity, latitude);
  return quadrantCusps(
    mc,
    intoArc(rising(30 - 2 * ad3), mc, asc),
    intoArc(rising(60 - ad3), mc, asc),
    asc,
    intoArc(rising(120 + ad3), asc, ic),
    intoArc(rising(150 + 2 * ad3), asc, ic)
  );
}

/**
 * Regiomontanus cusps: the celestial equator is divided into 30° arcs from the
 * meridian, and each division is projected onto the ecliptic by a great
 * circle through the north and south points of the horizon. The cusp at
 * k × 30° from the MC is the "rising point" for RAMC + k × 30° on a pole
 * height p with tan p = tan(latitude) × sin(k × 30°).
 */
export function regiomontanusCusps(ramcDeg: number, obliquity: number, latitude: number): number[] | null {
  const mc = midheaven(ramcDeg, obliquity);
  const asc = ascendant(ramcDeg, obliquity, latitude);
  const ic = normalizeDegrees(mc + 180);
  const cusp = (k: number, from: number, to: number) => {
    const poleHeight = Math.atan(tan(latitude) * sin(k * 30)) / RAD;
    return intoArc(risingPoint(ramcDeg + k * 30 - 90, obliquity, poleHeight), from, to);
  };
  // Beyond the polar circles the Ascendant may be the opposite of the point
  // actually rising (see ascendant()). The divisions then mirror, and Swiss
  // Ephemeris lists the cusps in reverse zodiacal order; we keep zodiacal
  // order with the MC on cusp 10. So SE's cusp n is our cusp 14 − n, and a
  // planet in its house n is in our house 13 − n (counting 0 as 12).
  const mirrored = Math.abs(normalizeDegrees(risingPoint(ramcDeg, obliquity, latitude) - asc + 180) - 180) > 90;
  return mirrored
    ? quadrantCusps(mc, cusp(5, mc, asc), cusp(4, mc, asc), asc, cusp(2, asc, ic), cusp(1, asc, ic))
    : quadrantCusps(mc, cusp(1, mc, asc), cusp(2, mc, asc), asc, cusp(4, asc, ic), cusp(5, asc, ic));
}

/** Porphyry cusps: each quadrant between the angles is split into equal thirds of ecliptic longitude. */
export function porphyryCusps(ascendantDeg: number, midheavenDeg: number): number[] | null {
  const ic = normalizeDegrees(midheavenDeg + 180);
  const upper = forwardArc(midheavenDeg, ascendantDeg) / 3;
  const lower = forwardArc(ascendantDeg, ic) / 3;
  return quadrantCusps(
    midheavenDeg,
    normalizeDegrees(midheavenDeg + upper),
    normalizeDegrees(midheavenDeg + 2 * upper),
    ascendantDeg,
    normalizeDegrees(ascendantDeg + lower),
    normalizeDegrees(ascendantDeg + 2 * lower)
  );
}

/** Equal houses: 30° steps from the exact Ascendant degree. The MC is not a cusp here. */
export function equalCusps(ascendantDeg: number): number[] {
  return Array.from({ length: 12 }, (_, i) => normalizeDegrees(ascendantDeg + i * 30));
}

/** Whole Sign cusps: the rising sign is the 1st house, each later sign the next house. */
export function wholeSignCusps(ascendantDeg: number): number[] {
  const first = Math.floor(normalizeDegrees(ascendantDeg) / 30) * 30;
  return Array.from({ length: 12 }, (_, i) => normalizeDegrees(first + i * 30));
}


/** Cusps for one system, or null where it is undefined (Placidus and Koch near the poles). */
export function houseCusps(
  system: HouseSystem,
  ramcDeg: number,
  obliquity: number,
  latitude: number
): number[] | null {
  const asc = ascendant(ramcDeg, obliquity, latitude);
  const mc = midheaven(ramcDeg, obliquity);
  switch (system) {
    case "placidus": return placidusCusps(ramcDeg, obliquity, latitude);
    case "koch": return kochCusps(ramcDeg, obliquity, latitude);
    case "regiomontanus": return regiomontanusCusps(ramcDeg, obliquity, latitude);
    case "porphyry": return porphyryCusps(asc, mc);
    case "equal": return equalCusps(asc);
    case "whole-sign": return wholeSignCusps(asc);
  }
}

/**
 * At the geographic poles the horizon coincides with the equator and the
 * Ascendant is undefined; latitudes are capped just short of them so every
 * system returns finite cusps.
 */
export const MAX_LATITUDE = 89.9;

export interface AnglesAndHouses {
  ascendant: number;
  midheaven: number;
  houses: Record<HouseSystem, NatalHouses>;
}

/**
 * Ascendant, Midheaven and cusps in every house system for a UTC moment and
 * place. A system that is undefined here (Placidus, Koch beyond the polar
 * circles) falls back to Whole Sign and is marked as such.
 */
export function computeAnglesAndHouses(
  date: Date,
  latitude: number,
  longitude: number
): AnglesAndHouses {
  const lat = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude));
  const obliquity = trueObliquity(date);
  const armc = ramc(date, longitude);
  const asc = ascendant(armc, obliquity, lat);
  const houses = Object.fromEntries(
    HOUSE_SYSTEM_IDS.map((requested) => {
      const cusps = houseCusps(requested, armc, obliquity, lat);
      return [
        requested,
        {
          requested,
          system: cusps ? requested : "whole-sign",
          fallback: !cusps,
          cusps: cusps ?? wholeSignCusps(asc),
        },
      ];
    })
  ) as Record<HouseSystem, NatalHouses>;
  return { ascendant: asc, midheaven: midheaven(armc, obliquity), houses };
}

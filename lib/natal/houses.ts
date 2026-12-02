/**
 * Angles (Ascendant, Midheaven) and house cusps.
 *
 * Pure spherical astronomy on top of astronomy-engine's apparent sidereal time
 * and true obliquity, so the frame matches the planet longitudes (apparent,
 * true ecliptic and equinox of date). All angles are in degrees.
 */
import * as Astronomy from "astronomy-engine";
import type { HouseSystem, NatalHouses } from "@/types";

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
const tan = (deg: number) => Math.tan(deg * RAD);

export function normalizeDegrees(deg: number): number {
  const value = deg % 360;
  return value < 0 ? value + 360 : value;
}

/** Forward arc from `from` to `to` along the zodiac, in [0, 360). */
export function forwardArc(from: number, to: number): number {
  return normalizeDegrees(to - from);
}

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
 * Ascendant: the ecliptic degree on the eastern horizon.
 *
 * Beyond the polar circles that intersection can fall more than 180° ahead of
 * the Midheaven, which would put the quadrants out of order. Like Swiss
 * Ephemeris (and so astro.com), we then use the opposite point, keeping the
 * Ascendant within the half of the zodiac that follows the Midheaven.
 */
export function ascendant(ramcDeg: number, obliquity: number, latitude: number): number {
  const asc = normalizeDegrees(
    Math.atan2(
      cos(ramcDeg),
      -(sin(ramcDeg) * cos(obliquity) + tan(latitude) * sin(obliquity))
    ) / RAD
  );
  const mc = midheaven(ramcDeg, obliquity);
  return forwardArc(mc, asc) > 180 ? normalizeDegrees(asc + 180) : asc;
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

  const ic = normalizeDegrees(mc + 180);
  // MC → 11 → 12 → ASC → 2 → 3 → IC must run forward, each step under 180°.
  const easternHalf = [mc, c11, c12, asc, c2, c3, ic];
  for (let i = 1; i < easternHalf.length; i++) {
    const step = forwardArc(easternHalf[i - 1], easternHalf[i]);
    if (step <= 0 || step >= 180) return null;
  }
  if (Math.abs(forwardArc(mc, ic) - 180) > 1e-6) return null;

  const opposite = (deg: number) => normalizeDegrees(deg + 180);
  return [
    asc, c2, c3, ic,
    opposite(c11), opposite(c12), opposite(asc), opposite(c2),
    opposite(c3), mc, c11, c12,
  ];
}

/** Whole Sign cusps: the rising sign is the 1st house, each later sign the next house. */
export function wholeSignCusps(ascendantDeg: number): number[] {
  const first = Math.floor(normalizeDegrees(ascendantDeg) / 30) * 30;
  return Array.from({ length: 12 }, (_, i) => normalizeDegrees(first + i * 30));
}

/** The house (1–12) containing `longitude`, given twelve cusps in zodiacal order. */
export function houseOf(longitude: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    if (forwardArc(start, longitude) < forwardArc(start, end)) return i + 1;
  }
  // Only reachable through floating-point edge cases on a cusp.
  return 1;
}

export interface AnglesAndHouses {
  ascendant: number;
  midheaven: number;
  houses: NatalHouses;
}

/** Ascendant, Midheaven and house cusps for a UTC moment and place; Placidus first. */
export function computeAnglesAndHouses(
  date: Date,
  latitude: number,
  longitude: number
): AnglesAndHouses {
  const obliquity = trueObliquity(date);
  const armc = ramc(date, longitude);
  const asc = ascendant(armc, obliquity, latitude);
  const mc = midheaven(armc, obliquity);
  const placidus = placidusCusps(armc, obliquity, latitude);
  const system: HouseSystem = placidus ? "placidus" : "whole-sign";
  return {
    ascendant: asc,
    midheaven: mc,
    houses: {
      system,
      placidusUnavailable: !placidus,
      cusps: placidus ?? wholeSignCusps(asc),
    },
  };
}

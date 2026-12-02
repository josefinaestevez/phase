/**
 * The Moon's nodes: where the Moon's orbit crosses the ecliptic. The north
 * (ascending) node is where the Moon crosses going north; the south node is
 * always exactly opposite.
 *
 * Both are in the planets' frame (geocentric, true ecliptic and equinox of date):
 * - True node (the default): the node of the Moon's instantaneous (osculating)
 *   orbit, from its geocentric position and velocity. The orbit normal
 *   h = r × v is rotated into the true ecliptic of date and crosses the
 *   ecliptic at longitude atan2(hx, −hy). It wobbles by up to ~1.5° around
 * - the mean node: the smoothed, steadily backwards-moving node from the
 *   standard polynomial (Meeus, Astronomical Algorithms, 2nd ed., eq. 47.7),
 *   moved from the mean to the true equinox by the nutation in longitude.
 */
import * as Astronomy from "astronomy-engine";
import type { NodeType } from "@/types";
import { normalizeDegrees } from "./angles";

const DAYS_PER_CENTURY = 36_525;

export function meanNode(date: Date): number {
  const time = Astronomy.MakeTime(date);
  const t = time.tt / DAYS_PER_CENTURY;
  const omega =
    125.0445479 -
    1934.1362891 * t +
    0.0020754 * t ** 2 +
    t ** 3 / 467_441 -
    t ** 4 / 60_616_000;
  const nutationInLongitude = Astronomy.e_tilt(time).dpsi / 3600; // arcseconds → degrees
  return normalizeDegrees(omega + nutationInLongitude);
}

export function trueNode(date: Date): number {
  const state = Astronomy.GeoMoonState(date);
  // Direction of the Moon's orbital angular momentum, in J2000 equatorial axes.
  const h = new Astronomy.Vector(
    state.y * state.vz - state.z * state.vy,
    state.z * state.vx - state.x * state.vz,
    state.x * state.vy - state.y * state.vx,
    state.t
  );
  const ecliptic = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECT(date), h);
  return normalizeDegrees((Math.atan2(ecliptic.x, -ecliptic.y) * 180) / Math.PI);
}

export function northNode(date: Date, type: NodeType): number {
  return type === "mean" ? meanNode(date) : trueNode(date);
}

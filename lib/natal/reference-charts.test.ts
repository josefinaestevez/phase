/**
 * Natal chart checks against an independent reference ephemeris.
 *
 * Expected values are Swiss Ephemeris 3.00 output from Astrodienst's public
 * swetest web interface (https://www.astro.com/swisseph/swetest.htm), run as
 *   swetest -b<d.m.yyyy> -ut<hh:mm> -p0123456789 -eswe -fPLs -house<lon>,<lat>,<P|W>
 * on 2026-12-02. That output is apparent geocentric longitude, true ecliptic
 * and equinox of date: the same frame as lib/transits. Values are copied as
 * printed (degrees, arcminutes, arcseconds) and not rounded.
 *
 * Tolerances: planets 0.01° (36″), Ascendant/Midheaven/cusps 0.002° (7.2″),
 * tighter than the original 0.1° / 0.5° targets. Observed differences were
 * at most ~11″ for planets and ~0.25″ for angles and cusps.
 */
import { describe, expect, it } from "vitest";
import type { BirthData, Planet } from "@/types";
import { computeNatalChart } from "./chart";
import { computeAnglesAndHouses } from "./houses";
import { getEclipticLongitude, PLANET_TO_BODY } from "@/lib/transits/ephemeris-provider";
import { toBirthData } from "@/lib/geo/timezone";

const PLANET_TOLERANCE = 0.01; // 36″
const ANGLE_TOLERANCE = 0.002; // 7.2″

const dms = (d: number, m: number, s: number) => d + m / 60 + s / 3600;

/** Shortest distance between two longitudes. */
function delta(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

type Planets = Record<Planet, number>;

function expectPlanets(date: Date, expected: Planets) {
  for (const [planet, longitude] of Object.entries(expected) as [Planet, number][]) {
    const actual = getEclipticLongitude(PLANET_TO_BODY[planet], date);
    expect(delta(actual, longitude), planet).toBeLessThanOrEqual(PLANET_TOLERANCE);
  }
}

function expectCusps(actual: number[], expected: number[]) {
  expect(actual).toHaveLength(12);
  expected.forEach((cusp, i) => {
    expect(delta(actual[i], cusp), `cusp ${i + 1}`).toBeLessThanOrEqual(ANGLE_TOLERANCE);
  });
}

describe("Albert Einstein (Astrodatabank AA, Placidus, mid-latitude)", () => {
  // Birth data: Astrodatabank "Einstein, Albert", Rodden AA (birth record):
  // 14 March 1879, 11:30 local mean time, Ulm, Germany, 48°N24', 10°E00'.
  // LMT at 10°E is UT+0:40, so the birth moment is 10:50 UT. (We pass UTC
  // directly: before 1893 Germany had no standard time and the IANA zone
  // Europe/Berlin uses Berlin's LMT, not Ulm's.)
  // Astrotheme publishes the Ascendant as 11°38' Cancer, matching below.
  const date = new Date("1879-03-14T10:50:00Z");
  const lat = 48.4;
  const lon = 10.0;

  it("matches Swiss Ephemeris planet longitudes", () => {
    expectPlanets(date, {
      Sun: dms(353, 30, 27.89),
      Moon: dms(254, 31, 33.29),
      Mercury: dms(3, 8, 37.99),
      Venus: dms(16, 59, 6.04),
      Mars: dms(296, 54, 51.2),
      Jupiter: dms(327, 29, 2.76),
      Saturn: dms(4, 11, 23.38),
      Uranus: dms(151, 17, 18.96),
      Neptune: dms(37, 52, 19.07),
      Pluto: dms(54, 43, 32.03),
    });
  });

  it("matches Swiss Ephemeris Ascendant, Midheaven and Placidus cusps", () => {
    const frame = computeAnglesAndHouses(date, lat, lon);
    expect(delta(frame.ascendant, dms(101, 38, 47.06))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(delta(frame.midheaven, dms(342, 50, 23.51))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(frame.houses.system).toBe("placidus");
    expect(frame.houses.placidusUnavailable).toBe(false);
    expectCusps(frame.houses.cusps, [
      dms(101, 38, 47.06), dms(118, 37, 2.07), dms(137, 48, 28.74), dms(162, 50, 23.51),
      dms(198, 19, 58.63), dms(243, 6, 34.1), dms(281, 38, 47.06), dms(298, 37, 2.07),
      dms(317, 48, 28.74), dms(342, 50, 23.51), dms(18, 19, 58.63), dms(63, 6, 34.1),
    ]);
  });
});

describe("Berlin on the 1990 spring-forward day (DST, through the timezone pipeline)", () => {
  // Synthetic birth moment, not a person: 25 March 1990, 03:30 local time in
  // Berlin (52°N31'12", 13°E24'18"). Central European Summer Time began that
  // morning at 02:00 CET (01:00 UT), so 03:30 is CEST (UT+2) = 01:30 UT.
  // Using the winter offset by mistake would move the Ascendant by ~15°.
  const input: BirthData = toBirthData({
    birthDate: "1990-03-25",
    birthTime: "03:30",
    birthPlace: "Berlin",
    lat: 52.52,
    lon: 13.405,
  });

  it("converts the local time with the summer-time offset", () => {
    expect(input.timezone).toBe("Europe/Berlin");
    expect(computeNatalChart(input).calculatedFor).toBe("1990-03-25T01:30:00.000Z");
  });

  it("matches Swiss Ephemeris planets, angles and Placidus cusps", () => {
    const chart = computeNatalChart(input);
    expectPlanets(new Date(chart.calculatedFor), {
      Sun: dms(4, 8, 33.2),
      Moon: dms(340, 11, 31.04),
      Mercury: dms(10, 10, 39.84),
      Venus: dms(317, 47, 53.87),
      Mars: dms(309, 56, 42.29),
      Jupiter: dms(92, 5, 10.56),
      Saturn: dms(294, 0, 8.73),
      Uranus: dms(279, 25, 13.42),
      Neptune: dms(284, 26, 8.39),
      Pluto: dms(227, 27, 54.73),
    });
    expect(delta(chart.angles!.ascendant, dms(273, 29, 50.01))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(delta(chart.angles!.midheaven, dms(220, 34, 54.28))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(chart.houses!.system).toBe("placidus");
    expectCusps(chart.houses!.cusps, [
      dms(273, 29, 50.01), dms(323, 28, 50.1), dms(10, 55, 59.25), dms(40, 34, 54.28),
      dms(60, 41, 59.8), dms(77, 5, 43.59), dms(93, 29, 50.01), dms(143, 28, 50.1),
      dms(190, 55, 59.25), dms(220, 34, 54.28), dms(240, 41, 59.8), dms(257, 5, 43.59),
    ]);
    // Swiss Ephemeris speed is negative for Pluto only.
    const retrograde = chart.planets.filter((p) => p.retrograde).map((p) => p.planet);
    expect(retrograde).toEqual(["Pluto"]);
  });
});

describe("Buenos Aires (southern hemisphere, Placidus)", () => {
  // Synthetic birth moment, not a person: 9 July 1985, 15:20 in Buenos Aires
  // (34°S36'13", 58°W22'54"), UT−3 with no DST that year = 18:20 UT.
  const input: BirthData = toBirthData({
    birthDate: "1985-07-09",
    birthTime: "15:20",
    birthPlace: "Buenos Aires",
    lat: -34.6037,
    lon: -58.3816,
  });

  it("matches Swiss Ephemeris planets, angles and Placidus cusps", () => {
    const chart = computeNatalChart(input);
    expect(chart.calculatedFor).toBe("1985-07-09T18:20:00.000Z");
    expectPlanets(new Date(chart.calculatedFor), {
      Sun: dms(107, 27, 49.13),
      Moon: dms(14, 30, 24.79),
      Mercury: dms(133, 34, 5.68),
      Venus: dms(63, 41, 34.2),
      Mars: dms(109, 59, 41.82),
      Jupiter: dms(315, 6, 54.89),
      Saturn: dms(231, 40, 30.44),
      Uranus: dms(254, 43, 55.1),
      Neptune: dms(271, 48, 57.86),
      Pluto: dms(211, 55, 34.34),
    });
    expect(delta(chart.angles!.ascendant, dms(252, 8, 6.47))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(delta(chart.angles!.midheaven, dms(141, 52, 38.01))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expectCusps(chart.houses!.cusps, [
      dms(252, 8, 6.47), dms(275, 18, 59.8), dms(297, 13, 53.34), dms(321, 52, 38.01),
      dms(353, 2, 31.43), dms(32, 9, 36.95), dms(72, 8, 6.47), dms(95, 18, 59.8),
      dms(117, 13, 53.34), dms(141, 52, 38.01), dms(173, 2, 31.43), dms(212, 9, 36.95),
    ]);
    // Swiss Ephemeris speeds are negative for Jupiter through Pluto.
    const retrograde = chart.planets.filter((p) => p.retrograde).map((p) => p.planet);
    expect(retrograde).toEqual(["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]);
  });
});

describe("Tromsø (69°N, Placidus undefined → Whole Sign)", () => {
  // Synthetic birth moment, not a person: 1 January 2000, 12:00 in Tromsø
  // (69°N38'57", 18°E57'19"), CET (UT+1) = 11:00 UT. For Placidus at this
  // place and time swetest reports "House method Placidus failed, Porphyry
  // calculated instead"; the Whole Sign cusps are from `-house…,W`.
  const input: BirthData = toBirthData({
    birthDate: "2000-01-01",
    birthTime: "12:00",
    birthPlace: "Tromsø",
    lat: 69.6492,
    lon: 18.9553,
  });

  it("falls back to Whole Sign and matches Swiss Ephemeris", () => {
    const chart = computeNatalChart(input);
    expect(chart.calculatedFor).toBe("2000-01-01T11:00:00.000Z");
    expectPlanets(new Date(chart.calculatedFor), {
      Sun: dms(280, 19, 35.19),
      Moon: dms(222, 49, 21.84),
      Mercury: dms(271, 49, 27.98),
      Venus: dms(241, 30, 55.48),
      Mars: dms(327, 55, 51.54),
      Jupiter: dms(25, 15, 5.01),
      Saturn: dms(40, 23, 47.39),
      Uranus: dms(314, 48, 25.53),
      Neptune: dms(303, 11, 29.51),
      Pluto: dms(251, 27, 11.93),
    });
    expect(delta(chart.angles!.ascendant, dms(306, 29, 3.09))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(delta(chart.angles!.midheaven, dms(283, 13, 44.51))).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(chart.houses!.system).toBe("whole-sign");
    expect(chart.houses!.placidusUnavailable).toBe(true);
    expect(chart.houses!.cusps).toEqual([300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270]);
  });
});

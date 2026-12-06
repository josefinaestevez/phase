/**
 * Natal chart checks against an independent reference ephemeris.
 *
 * Expected values are Swiss Ephemeris 3.00 output from Astrodienst's public
 * swetest web interface (https://www.astro.com/swisseph/swetest.htm), run on
 * 2026-12-02 as
 *   swetest -b<d.m.yyyy> -ut<hh:mm> -p0123456789 -eswe -fPLs -house<lon>,<lat>,<letter>
 * with house letters P (Placidus), K (Koch), W (Whole Sign), E (Equal),
 * O (Porphyry) and R (Regiomontanus), and -pmt for the mean and true lunar
 * nodes. The output is apparent geocentric longitude, true ecliptic and
 * equinox of date: the same frame as lib/transits. Values are copied as
 * printed (degrees, arcminutes, arcseconds to 0.01″).
 *
 * Tolerances: planets 0.01° (36″); Ascendant, Midheaven and cusps 0.002°
 * (7.2″); both nodes 0.01°. Swiss Ephemeris' true node is the osculating node
 * of the Moon's orbit, which is what lib/natal/nodes.ts computes. Observed
 * differences: planets ≤ 11.1″, angles and cusps ≤ 0.3″, mean node ≤ 0.2″,
 * true node ≤ 7.6″.
 *
 * Tromsø, above the polar circle: Swiss Ephemeris reports Placidus and Koch
 * as "failed, Porphyry calculated instead"; we fall back to Whole Sign
 * (checked against its W output). For Regiomontanus there it lists the cusps
 * in reverse zodiacal order with the IC on cusp 10; we return the same twelve
 * points in zodiacal order with the MC on cusp 10: SE's cusp n is our cusp
 * 14 − n, so a planet in its house n is in our house 13 − n (checked below).
 */
import { describe, expect, it } from "vitest";
import type { BirthData, HouseSystem, Planet } from "@/types";
import { computeNatalChart, isRetrograde } from "./chart";
import { computeAnglesAndHouses } from "./houses";
import { meanNode, trueNode } from "./nodes";
import { getEclipticLongitude, PLANET_TO_BODY } from "@/lib/transits/ephemeris-provider";
import { toBirthData } from "@/lib/geo/timezone";

const PLANET_TOLERANCE = 0.01; // 36″
const ANGLE_TOLERANCE = 0.002; // 7.2″
const NODE_TOLERANCE = 0.01; // 36″

const dms = (d: number, m: number, s: number) => d + m / 60 + s / 3600;

/** Shortest distance between two longitudes. */
function delta(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

interface ReferenceChart {
  name: string;
  /** Birth details sent through the app's own local time → UTC conversion, if any. */
  input?: BirthData;
  utc: string;
  lat: number;
  lon: number;
  planets: Record<Planet, number>;
  ascendant: number;
  midheaven: number;
  nodes: { mean: number; true: number };
  houses: Partial<Record<HouseSystem, number[]>>;
  retrograde: Planet[];
}

const CHARTS: ReferenceChart[] = [
  {
    // Birth data: Astrodatabank "Einstein, Albert", Rodden AA (birth record):
    // 14 March 1879, 11:30 local mean time, Ulm, Germany, 48°N24', 10°E00'.
    // LMT at 10°E is UT+0:40, so the birth moment is 10:50 UT (passed as UTC:
    // the IANA zone Europe/Berlin would use Berlin's LMT, not Ulm's).
    // Astrotheme publishes the Ascendant as 11°38' Cancer, matching below.
    // (Astrodatabank itself could not be fetched; the birth data was taken
    // from sources quoting it and cross-checked with Astrotheme.)
    name: "Albert Einstein (Astrodatabank AA, mid-latitude)",
    utc: "1879-03-14T10:50:00.000Z",
    lat: 48.4,
    lon: 10.0,
    planets: {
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
    },
    ascendant: dms(101, 38, 47.06),
    midheaven: dms(342, 50, 23.51),
    nodes: { mean: dms(301, 28, 49.31), true: dms(302, 43, 52.59) },
    retrograde: ["Uranus"],
    houses: {
      placidus: [
        dms(101, 38, 47.06),
        dms(118, 37, 2.07),
        dms(137, 48, 28.74),
        dms(162, 50, 23.51),
        dms(198, 19, 58.63),
        dms(243, 6, 34.1),
        dms(281, 38, 47.06),
        dms(298, 37, 2.07),
        dms(317, 48, 28.74),
        dms(342, 50, 23.51),
        dms(18, 19, 58.63),
        dms(63, 6, 34.1),
      ],
      koch: [
        dms(101, 38, 47.06),
        dms(122, 53, 10.54),
        dms(142, 54, 25.69),
        dms(162, 50, 23.51),
        dms(218, 20, 47.14),
        dms(256, 5, 11.56),
        dms(281, 38, 47.06),
        dms(302, 53, 10.54),
        dms(322, 54, 25.69),
        dms(342, 50, 23.51),
        dms(38, 20, 47.14),
        dms(76, 5, 11.56),
      ],
      equal: [
        dms(101, 38, 47.06),
        dms(131, 38, 47.06),
        dms(161, 38, 47.06),
        dms(191, 38, 47.06),
        dms(221, 38, 47.06),
        dms(251, 38, 47.06),
        dms(281, 38, 47.06),
        dms(311, 38, 47.06),
        dms(341, 38, 47.06),
        dms(11, 38, 47.06),
        dms(41, 38, 47.06),
        dms(71, 38, 47.06),
      ],
      porphyry: [
        dms(101, 38, 47.06),
        dms(122, 2, 39.21),
        dms(142, 26, 31.36),
        dms(162, 50, 23.51),
        dms(202, 26, 31.36),
        dms(242, 2, 39.21),
        dms(281, 38, 47.06),
        dms(302, 2, 39.21),
        dms(322, 26, 31.36),
        dms(342, 50, 23.51),
        dms(22, 26, 31.36),
        dms(62, 2, 39.21),
      ],
      regiomontanus: [
        dms(101, 38, 47.06),
        dms(122, 18, 24.11),
        dms(140, 17, 34.45),
        dms(162, 50, 23.51),
        dms(200, 13, 16.94),
        dms(248, 51, 15.93),
        dms(281, 38, 47.06),
        dms(302, 18, 24.11),
        dms(320, 17, 34.45),
        dms(342, 50, 23.51),
        dms(20, 13, 16.94),
        dms(68, 51, 15.93),
      ],
      "whole-sign": [
        dms(90, 0, 0),
        dms(120, 0, 0),
        dms(150, 0, 0),
        dms(180, 0, 0),
        dms(210, 0, 0),
        dms(240, 0, 0),
        dms(270, 0, 0),
        dms(300, 0, 0),
        dms(330, 0, 0),
        dms(0, 0, 0),
        dms(30, 0, 0),
        dms(60, 0, 0),
      ],
    },
  },
  {
    // Synthetic birth moment, not a person: 25 March 1990, 03:30 local time in
    // Berlin (52°N31'12", 13°E24'18"). Central European Summer Time began that
    // morning at 02:00 CET (01:00 UT), so 03:30 is CEST (UT+2) = 01:30 UT.
    // Using the winter offset by mistake would move the Ascendant by ~15°.
    name: "Berlin on the 1990 spring-forward day (DST)",
    input: { birthDate: "1990-03-25", birthTime: "03:30", birthPlace: "Berlin", lat: 52.52, lon: 13.405 },
    utc: "1990-03-25T01:30:00.000Z",
    lat: 52.52,
    lon: 13.405,
    planets: {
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
    },
    ascendant: dms(273, 29, 50.01),
    midheaven: dms(220, 34, 54.28),
    nodes: { mean: dms(314, 3, 47.12), true: dms(315, 31, 43.16) },
    retrograde: ["Pluto"],
    houses: {
      placidus: [
        dms(273, 29, 50.01),
        dms(323, 28, 50.1),
        dms(10, 55, 59.25),
        dms(40, 34, 54.28),
        dms(60, 41, 59.8),
        dms(77, 5, 43.59),
        dms(93, 29, 50.01),
        dms(143, 28, 50.1),
        dms(190, 55, 59.25),
        dms(220, 34, 54.28),
        dms(240, 41, 59.8),
        dms(257, 5, 43.59),
      ],
      koch: [
        dms(273, 29, 50.01),
        dms(300, 50, 4.29),
        dms(346, 24, 27.22),
        dms(40, 34, 54.28),
        dms(56, 43, 0.22),
        dms(73, 44, 34.64),
        dms(93, 29, 50.01),
        dms(120, 50, 4.29),
        dms(166, 24, 27.22),
        dms(220, 34, 54.28),
        dms(236, 43, 0.22),
        dms(253, 44, 34.64),
      ],
      equal: [
        dms(273, 29, 50.01),
        dms(303, 29, 50.01),
        dms(333, 29, 50.01),
        dms(3, 29, 50.01),
        dms(33, 29, 50.01),
        dms(63, 29, 50.01),
        dms(93, 29, 50.01),
        dms(123, 29, 50.01),
        dms(153, 29, 50.01),
        dms(183, 29, 50.01),
        dms(213, 29, 50.01),
        dms(243, 29, 50.01),
      ],
      porphyry: [
        dms(273, 29, 50.01),
        dms(315, 51, 31.43),
        dms(358, 13, 12.86),
        dms(40, 34, 54.28),
        dms(58, 13, 12.86),
        dms(75, 51, 31.43),
        dms(93, 29, 50.01),
        dms(135, 51, 31.43),
        dms(178, 13, 12.86),
        dms(220, 34, 54.28),
        dms(238, 13, 12.86),
        dms(255, 51, 31.43),
      ],
      regiomontanus: [
        dms(273, 29, 50.01),
        dms(317, 14, 31.78),
        dms(12, 20, 38.92),
        dms(40, 34, 54.28),
        dms(57, 5, 30.03),
        dms(72, 8, 2.65),
        dms(93, 29, 50.01),
        dms(137, 14, 31.78),
        dms(192, 20, 38.92),
        dms(220, 34, 54.28),
        dms(237, 5, 30.03),
        dms(252, 8, 2.65),
      ],
      "whole-sign": [
        dms(270, 0, 0),
        dms(300, 0, 0),
        dms(330, 0, 0),
        dms(0, 0, 0),
        dms(30, 0, 0),
        dms(60, 0, 0),
        dms(90, 0, 0),
        dms(120, 0, 0),
        dms(150, 0, 0),
        dms(180, 0, 0),
        dms(210, 0, 0),
        dms(240, 0, 0),
      ],
    },
  },
  {
    // Synthetic birth moment, not a person: 9 July 1985, 15:20 in Buenos Aires
    // (34°S36'13", 58°W22'54"), UT−3 with no DST that year = 18:20 UT.
    name: "Buenos Aires (southern hemisphere)",
    input: { birthDate: "1985-07-09", birthTime: "15:20", birthPlace: "Buenos Aires", lat: -34.6037, lon: -58.3816 },
    utc: "1985-07-09T18:20:00.000Z",
    lat: -34.6037,
    lon: -58.3816,
    planets: {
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
    },
    ascendant: dms(252, 8, 6.47),
    midheaven: dms(141, 52, 38.01),
    nodes: { mean: dms(45, 5, 59.72), true: dms(46, 11, 32.25) },
    retrograde: ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"],
    houses: {
      placidus: [
        dms(252, 8, 6.47),
        dms(275, 18, 59.8),
        dms(297, 13, 53.34),
        dms(321, 52, 38.01),
        dms(353, 2, 31.43),
        dms(32, 9, 36.95),
        dms(72, 8, 6.47),
        dms(95, 18, 59.8),
        dms(117, 13, 53.34),
        dms(141, 52, 38.01),
        dms(173, 2, 31.43),
        dms(212, 9, 36.95),
      ],
      koch: [
        dms(252, 8, 6.47),
        dms(277, 27, 27.18),
        dms(300, 1, 4.07),
        dms(321, 52, 38.01),
        dms(1, 29, 28.94),
        dms(40, 42, 27.13),
        dms(72, 8, 6.47),
        dms(97, 27, 27.18),
        dms(120, 1, 4.07),
        dms(141, 52, 38.01),
        dms(181, 29, 28.94),
        dms(220, 42, 27.13),
      ],
      equal: [
        dms(252, 8, 6.47),
        dms(282, 8, 6.47),
        dms(312, 8, 6.47),
        dms(342, 8, 6.47),
        dms(12, 8, 6.47),
        dms(42, 8, 6.47),
        dms(72, 8, 6.47),
        dms(102, 8, 6.47),
        dms(132, 8, 6.47),
        dms(162, 8, 6.47),
        dms(192, 8, 6.47),
        dms(222, 8, 6.47),
      ],
      porphyry: [
        dms(252, 8, 6.47),
        dms(275, 22, 56.99),
        dms(298, 37, 47.5),
        dms(321, 52, 38.01),
        dms(358, 37, 47.5),
        dms(35, 22, 56.99),
        dms(72, 8, 6.47),
        dms(95, 22, 56.99),
        dms(118, 37, 47.5),
        dms(141, 52, 38.01),
        dms(178, 37, 47.5),
        dms(215, 22, 56.99),
      ],
      regiomontanus: [
        dms(252, 8, 6.47),
        dms(278, 20, 2.05),
        dms(299, 24, 44.41),
        dms(321, 52, 38.01),
        dms(352, 38, 10.22),
        dms(34, 26, 35.56),
        dms(72, 8, 6.47),
        dms(98, 20, 2.05),
        dms(119, 24, 44.41),
        dms(141, 52, 38.01),
        dms(172, 38, 10.22),
        dms(214, 26, 35.56),
      ],
      "whole-sign": [
        dms(240, 0, 0),
        dms(270, 0, 0),
        dms(300, 0, 0),
        dms(330, 0, 0),
        dms(0, 0, 0),
        dms(30, 0, 0),
        dms(60, 0, 0),
        dms(90, 0, 0),
        dms(120, 0, 0),
        dms(150, 0, 0),
        dms(180, 0, 0),
        dms(210, 0, 0),
      ],
    },
  },
  {
    // Synthetic birth moment, not a person: 1 January 2000, 12:00 in Tromsø
    // (69°N38'57", 18°E57'19"), CET (UT+1) = 11:00 UT, above the polar circle.
    name: "Tromsø (69°N, beyond the polar circle)",
    input: { birthDate: "2000-01-01", birthTime: "12:00", birthPlace: "Tromsø", lat: 69.6492, lon: 18.9553 },
    utc: "2000-01-01T11:00:00.000Z",
    lat: 69.6492,
    lon: 18.9553,
    planets: {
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
    },
    ascendant: dms(306, 29, 3.09),
    midheaven: dms(283, 13, 44.51),
    nodes: { mean: dms(125, 2, 34.27), true: dms(123, 57, 22.65) },
    retrograde: ["Saturn"],
    houses: {
      equal: [
        dms(306, 29, 3.09),
        dms(336, 29, 3.09),
        dms(6, 29, 3.09),
        dms(36, 29, 3.09),
        dms(66, 29, 3.09),
        dms(96, 29, 3.09),
        dms(126, 29, 3.09),
        dms(156, 29, 3.09),
        dms(186, 29, 3.09),
        dms(216, 29, 3.09),
        dms(246, 29, 3.09),
        dms(276, 29, 3.09),
      ],
      porphyry: [
        dms(306, 29, 3.09),
        dms(358, 43, 56.9),
        dms(50, 58, 50.7),
        dms(103, 13, 44.51),
        dms(110, 58, 50.7),
        dms(118, 43, 56.9),
        dms(126, 29, 3.09),
        dms(178, 43, 56.9),
        dms(230, 58, 50.7),
        dms(283, 13, 44.51),
        dms(290, 58, 50.7),
        dms(298, 43, 56.9),
      ],
      "whole-sign": [300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270],
    },
  },
];

describe.each(CHARTS)("$name", (ref) => {
  const date = new Date(ref.utc);
  const frame = computeAnglesAndHouses(date, ref.lat, ref.lon);

  if (ref.input) {
    it("converts the local birth time to the expected UTC moment", () => {
      expect(computeNatalChart(toBirthData(ref.input!)).calculatedFor).toBe(ref.utc);
    });
  }

  it("matches Swiss Ephemeris planet longitudes and retrograde flags", () => {
    for (const [planet, longitude] of Object.entries(ref.planets) as [Planet, number][]) {
      const actual = getEclipticLongitude(PLANET_TO_BODY[planet], date);
      expect(delta(actual, longitude), planet).toBeLessThanOrEqual(PLANET_TOLERANCE);
    }
    const retrograde = (Object.keys(ref.planets) as Planet[]).filter((p) => isRetrograde(p, date));
    expect(retrograde).toEqual(ref.retrograde);
  });

  it("matches the Swiss Ephemeris mean and true lunar nodes", () => {
    expect(delta(meanNode(date), ref.nodes.mean), "mean node").toBeLessThanOrEqual(NODE_TOLERANCE);
    expect(delta(trueNode(date), ref.nodes.true), "true node").toBeLessThanOrEqual(NODE_TOLERANCE);
  });

  it("matches the Swiss Ephemeris Ascendant and Midheaven", () => {
    expect(delta(frame.ascendant, ref.ascendant)).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    expect(delta(frame.midheaven, ref.midheaven)).toBeLessThanOrEqual(ANGLE_TOLERANCE);
  });

  it.each(Object.entries(ref.houses) as [HouseSystem, number[]][])(
    "matches Swiss Ephemeris %s cusps",
    (system, expected) => {
      const houses = frame.houses[system];
      expect(houses.system).toBe(system);
      expect(houses.cusps).toHaveLength(12);
      expect(expected).toHaveLength(12);
      expected.forEach((cusp, i) => {
        expect(delta(houses.cusps[i], cusp), `cusp ${i + 1}`).toBeLessThanOrEqual(ANGLE_TOLERANCE);
      });
    }
  );
});

describe("Tromsø: systems undefined beyond the polar circle", () => {
  const frame = computeAnglesAndHouses(new Date("2000-01-01T11:00:00Z"), 69.6492, 18.9553);

  it.each(["placidus", "koch"] as const)("falls back from %s to Whole Sign", (system) => {
    expect(frame.houses[system]).toMatchObject({ requested: system, system: "whole-sign", fallback: true });
    expect(frame.houses[system].cusps).toEqual(frame.houses["whole-sign"].cusps);
  });

  it("returns Swiss Ephemeris' Regiomontanus cusps in zodiacal order (its house n = our 14 − n)", () => {
    const swissEphemeris = [
      dms(306, 29, 3.09),
      dms(291, 18, 45.92),
      dms(286, 42, 14.23),
      dms(283, 13, 44.51),
      dms(278, 23, 26.91),
      dms(260, 29, 46.21),
      dms(126, 29, 3.09),
      dms(111, 18, 45.92),
      dms(106, 42, 14.23),
      dms(103, 13, 44.51),
      dms(98, 23, 26.91),
      dms(80, 29, 46.21),
    ];
    const { cusps, fallback } = frame.houses.regiomontanus;
    expect(fallback).toBe(false);
    expect(cusps).toHaveLength(12);
    cusps.forEach((cusp, i) => {
      const house = i + 1;
      const theirs = swissEphemeris[(((14 - house - 1) % 12) + 12) % 12];
      expect(delta(cusp, theirs), `cusp ${house}`).toBeLessThanOrEqual(ANGLE_TOLERANCE);
    });
    expect(delta(cusps[9], frame.midheaven)).toBeLessThan(1e-9);
  });
});

/**
 * Real ephemeris transit provider using the astronomy-engine library.
 * Calculates actual planetary positions for a given date and finds
 * aspects between transiting (current) planets and natal (birth) planets.
 *
 * Accuracy: ecliptic longitudes accurate to < 1° for all major planets.
 * Without birth time: Moon may be off by up to ±12° (moves ~0.5°/hr).
 * With birth time + UTC offset: Moon is accurate to < 1°.
 */
import * as Astronomy from "astronomy-engine";
import type {
  Planet,
  ZodiacSign,
  PlanetPosition,
  AspectType,
  Transit,
  TransitResult,
  BirthData,
} from "@/types";
import {
  generateTransitDescription,
  generateTransitLabel,
  getIntensity,
} from "./interpretations";

const ZODIAC_SIGNS: ZodiacSign[] = [
  "Aries", "Taurus", "Gemini", "Cancer",
  "Leo", "Virgo", "Libra", "Scorpio",
  "Sagittarius", "Capricorn", "Aquarius", "Pisces",
];

// Map from our Planet type to astronomy-engine Body enum
const PLANET_TO_BODY: Record<Planet, Astronomy.Body> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mercury: Astronomy.Body.Mercury,
  Venus: Astronomy.Body.Venus,
  Mars: Astronomy.Body.Mars,
  Jupiter: Astronomy.Body.Jupiter,
  Saturn: Astronomy.Body.Saturn,
  Uranus: Astronomy.Body.Uranus,
  Neptune: Astronomy.Body.Neptune,
  Pluto: Astronomy.Body.Pluto,
};

// Planets to calculate natal positions for (traditional + modern personal planets)
const NATAL_PLANETS: Planet[] = [
  "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn",
];

// All planets to use as transiting (includes outer/generational planets)
const TRANSIT_PLANETS: Planet[] = [
  "Sun", "Moon", "Mercury", "Venus", "Mars",
  "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
];

// Aspect definitions: angle in degrees and maximum orb
const ASPECTS: { type: AspectType; angle: number; orb: number }[] = [
  { type: "conjunction", angle: 0, orb: 8 },
  { type: "sextile", angle: 60, orb: 6 },
  { type: "square", angle: 90, orb: 8 },
  { type: "trine", angle: 120, orb: 8 },
  { type: "opposition", angle: 180, orb: 8 },
];

function getEclipticLongitude(body: Astronomy.Body, date: Date): number {
  const time = Astronomy.MakeTime(date);

  if (body === Astronomy.Body.Sun) {
    // SunPosition returns ecliptic coordinates directly
    return Astronomy.SunPosition(time).elon;
  }

  // For all other bodies, get geocentric equatorial vector then rotate to ecliptic
  const geoVec = Astronomy.GeoVector(body, time, false);

  // Rotate from J2000 equatorial (EQJ) to ecliptic (ECL)
  const rot = Astronomy.Rotation_EQJ_ECL();
  const eclVec = Astronomy.RotateVector(rot, geoVec);

  // Compute ecliptic longitude from Cartesian ecliptic coordinates
  const lon = Math.atan2(eclVec.y, eclVec.x) * (180 / Math.PI);
  return (lon + 360) % 360;
}

function longitudeToPosition(planet: Planet, longitude: number): PlanetPosition {
  const signIndex = Math.floor(longitude / 30);
  const degreeInSign = longitude % 30;
  return {
    planet,
    longitude,
    sign: ZODIAC_SIGNS[signIndex],
    degreeInSign: Math.round(degreeInSign * 10) / 10,
  };
}

function getAngularDifference(lon1: number, lon2: number): number {
  let diff = Math.abs(lon1 - lon2);
  if (diff > 180) diff = 360 - diff;
  return diff;
}

function findAspect(lon1: number, lon2: number) {
  const diff = getAngularDifference(lon1, lon2);
  for (const aspect of ASPECTS) {
    const orb = Math.abs(diff - aspect.angle);
    if (orb <= aspect.orb) {
      return { type: aspect.type, orb: Math.round(orb * 10) / 10 };
    }
  }
  return null;
}

/**
 * Construct the birth moment as a UTC Date.
 * - With time + offset: converts local birth time to UTC precisely.
 * - Without time: defaults to noon UTC on the birth date (±12° Moon error).
 */
function buildBirthDate(birthData: BirthData): Date {
  if (birthData.birthTime) {
    const offset = birthData.utcOffset ?? 0;
    const sign = offset >= 0 ? "+" : "-";
    const absOffset = Math.abs(offset);
    const hh = String(Math.floor(absOffset)).padStart(2, "0");
    const mm = String(Math.round((absOffset % 1) * 60)).padStart(2, "0");
    return new Date(`${birthData.birthDate}T${birthData.birthTime}:00${sign}${hh}:${mm}`);
  }
  return new Date(birthData.birthDate + "T12:00:00Z");
}

export async function getTransits(
  birthData: BirthData,
  today: Date = new Date()
): Promise<TransitResult> {
  const birthDate = buildBirthDate(birthData);

  // Calculate natal planetary positions (from birth date)
  const natalPositions: PlanetPosition[] = NATAL_PLANETS.map((planet) => {
    const lon = getEclipticLongitude(PLANET_TO_BODY[planet], birthDate);
    return longitudeToPosition(planet, lon);
  });

  // Calculate current (transiting) planetary positions
  const currentPositions: PlanetPosition[] = TRANSIT_PLANETS.map((planet) => {
    const lon = getEclipticLongitude(PLANET_TO_BODY[planet], today);
    return longitudeToPosition(planet, lon);
  });

  // Find all active aspects between transiting and natal planets
  const transits: Transit[] = [];

  for (const current of currentPositions) {
    for (const natal of natalPositions) {
      // Skip trivial same-planet transits for fast-moving personal planets
      // (e.g. transit Sun conjunct natal Sun = solar return, which is worth showing)
      const aspect = findAspect(current.longitude, natal.longitude);
      if (!aspect) continue;

      const id = `${current.planet}-${aspect.type}-${natal.planet}`;
      transits.push({
        id,
        transitPlanet: current.planet,
        natalPlanet: natal.planet,
        aspect,
        intensity: getIntensity(aspect.orb),
        label: generateTransitLabel(current.planet, aspect.type, natal.planet),
        description: generateTransitDescription(
          current.planet,
          natal.planet,
          aspect.type
        ),
        transitPosition: current,
        natalPosition: natal,
      });
    }
  }

  // Sort: stronger (tighter orb) first, then by importance (outer planets first)
  const PLANET_WEIGHT: Record<Planet, number> = {
    Pluto: 10, Neptune: 9, Uranus: 8, Saturn: 7, Jupiter: 6,
    Mars: 5, Venus: 4, Mercury: 3, Sun: 2, Moon: 1,
  };

  transits.sort((a, b) => {
    if (a.intensity !== b.intensity) {
      const order = { strong: 0, moderate: 1, mild: 2 };
      return order[a.intensity] - order[b.intensity];
    }
    return PLANET_WEIGHT[b.transitPlanet] - PLANET_WEIGHT[a.transitPlanet];
  });

  return {
    transits,
    natalPositions,
    currentPositions,
    calculatedFor: today.toISOString().split("T")[0],
    provider: "ephemeris",
  };
}

// All core domain types for Phase

export type Planet =
  | "Sun"
  | "Moon"
  | "Mercury"
  | "Venus"
  | "Mars"
  | "Jupiter"
  | "Saturn"
  | "Uranus"
  | "Neptune"
  | "Pluto";

export type ZodiacSign =
  | "Aries"
  | "Taurus"
  | "Gemini"
  | "Cancer"
  | "Leo"
  | "Virgo"
  | "Libra"
  | "Scorpio"
  | "Sagittarius"
  | "Capricorn"
  | "Aquarius"
  | "Pisces";

export type AspectType =
  | "conjunction"
  | "sextile"
  | "square"
  | "trine"
  | "opposition";

export type TransitIntensity = "mild" | "moderate" | "strong";

// Input from the user
export interface BirthData {
  birthDate: string;    // ISO date string, e.g. "1990-06-15"
  birthPlace: string;   // display name, e.g. "New York City, New York, United States"
  birthTime?: string;   // optional, HH:MM format, e.g. "14:30"
  lat?: number;         // from place autocomplete; used to resolve timezone server-side
  lon?: number;
  // Internal — IANA zone resolved from lat/lon by the API route, never sent by the client
  timezone?: string;
}

// Position of a planet in the zodiac
export interface PlanetPosition {
  planet: Planet;
  longitude: number; // ecliptic longitude 0–360
  sign: ZodiacSign;
  degreeInSign: number; // 0–30
}

// An aspect between two planetary positions
export interface Aspect {
  type: AspectType;
  orb: number; // degrees from exact
}

// A single transit: transiting planet aspecting a natal planet
export interface Transit {
  id: string;
  transitPlanet: Planet;
  natalPlanet: Planet;
  aspect: Aspect;
  intensity: TransitIntensity;
  label: string; // e.g. "Jupiter trine natal Sun"
  description: string; // grounded, readable explanation
  transitPosition: PlanetPosition;
  natalPosition: PlanetPosition;
}

// Full result returned by the transit service
export interface TransitResult {
  transits: Transit[];
  natalPositions: PlanetPosition[];
  currentPositions: PlanetPosition[];
  calculatedFor: string; // ISO timestamp; the client formats it in its own timezone
  provider: "ephemeris" | "mock";
}

// API request / response shapes
export interface TransitRequest {
  birthDate: string;
  birthPlace: string;
  birthTime?: string;
  lat?: number;
  lon?: number;
}

export interface TransitResponse {
  data?: TransitResult;
  error?: string;
}

// ── Natal chart ──────────────────────────────────────────────────────────────

/** Placidus by default; Whole Sign where Placidus is undefined (polar latitudes). */
export type HouseSystem = "placidus" | "whole-sign";

export interface NatalPlanet extends PlanetPosition {
  retrograde: boolean;
  /** 1–12; only present when the birth time (and so the houses) is known. */
  house?: number;
}

export interface NatalAspect {
  id: string;
  planetA: Planet;
  planetB: Planet;
  aspect: Aspect;
}

export interface NatalAngles {
  ascendant: number; // ecliptic longitude 0–360
  midheaven: number;
}

export interface NatalHouses {
  system: HouseSystem;
  /** True when Placidus was asked for but undefined here, so Whole Sign was used. */
  placidusUnavailable: boolean;
  /** Twelve cusp longitudes; cusps[0] is the 1st house. */
  cusps: number[];
}

export interface NatalChart {
  planets: NatalPlanet[];
  aspects: NatalAspect[];
  /** Angles and houses need the birth time and place; absent otherwise. */
  angles?: NatalAngles;
  houses?: NatalHouses;
  birthTimeKnown: boolean;
  /** The birth moment the chart was cast for, as a UTC ISO timestamp. */
  calculatedFor: string;
}

export interface ChartResponse {
  data?: NatalChart;
  error?: string;
}

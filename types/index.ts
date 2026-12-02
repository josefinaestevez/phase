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

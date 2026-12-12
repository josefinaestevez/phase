import type { BirthDateRangeError } from "@/lib/birth-date";

// All core domain types for Phase

export type Planet =
  "Sun" | "Moon" | "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn" | "Uranus" | "Neptune" | "Pluto";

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

export type AspectType = "conjunction" | "sextile" | "square" | "trine" | "opposition";

export type TransitIntensity = "mild" | "moderate" | "strong";

// Input from the user
export interface BirthData {
  birthDate: string; // ISO date string, e.g. "1990-06-15"
  birthPlace: string; // display name, e.g. "New York City, New York, United States"
  birthTime?: string; // optional, HH:MM format, e.g. "14:30"
  lat?: number; // from place autocomplete; used to resolve timezone server-side
  lon?: number;
  // Internal — IANA zone resolved from lat/lon by the API route, never sent by the client
  timezone?: string;
}

// Position of a planet in the zodiac
export interface PlanetPosition {
  planet: Planet;
  longitude: number; // ecliptic longitude 0–360
  sign: ZodiacSign;
  degreeInSign: number; // [0, 30) for new calculations; legacy snapshots may contain 30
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
  field?: TransitInputField;
  birthDateError?: BirthDateRangeError;
}

export type TransitInputField = "birthDate" | "birthTime" | "birthPlace";

/** Why a chosen birthplace can't be used: its timezone is needed to read the birth time. */
export type BirthPlaceError = "noTimezone";

// ── Natal chart ──────────────────────────────────────────────────────────────

/** House systems the reader can choose; Placidus is the default. */
export type HouseSystem = "placidus" | "koch" | "whole-sign" | "equal" | "porphyry" | "regiomontanus";

/** True (osculating, the default) or mean lunar node. */
export type NodeType = "true" | "mean";

export type LunarNode = "North Node" | "South Node";

export interface NatalPlanet extends PlanetPosition {
  retrograde: boolean;
  /** 1–12 in the selected house system; only when the houses are known. */
  house?: number;
}

export interface NatalAspect {
  id: string;
  planetA: Planet;
  planetB: Planet;
  aspect: Aspect;
}

/** A planet within the node orb of a node (conjunct the South Node = opposite the North Node). */
export interface NodeContact {
  id: string;
  planet: Planet;
  node: LunarNode;
  orb: number;
}

/** One node convention as computed on the server: longitudes and contacts. */
export interface NodeLongitudes {
  north: number;
  south: number;
  contacts: NodeContact[];
}

export interface NodePosition {
  node: LunarNode;
  longitude: number;
  house?: number;
}

export interface NatalAngles {
  ascendant: number; // ecliptic longitude 0–360
  midheaven: number;
}

export interface NatalHouses {
  /** The system the reader asked for. */
  requested: HouseSystem;
  /** The system actually used: Whole Sign when the requested one is undefined here. */
  system: HouseSystem;
  fallback: boolean;
  /** Twelve cusp longitudes; cusps[0] is the 1st house. */
  cusps: number[];
}

/** What /api/chart returns: every house system and both nodes, so settings switch instantly. */
export interface NatalChart {
  planets: NatalPlanet[];
  aspects: NatalAspect[];
  nodes: Record<NodeType, NodeLongitudes>;
  /** Angles and houses need the birth time and place; absent otherwise. */
  angles?: NatalAngles;
  houses?: Record<HouseSystem, NatalHouses>;
  birthTimeKnown: boolean;
  /** The birth moment the chart was cast for, as a UTC ISO timestamp. */
  calculatedFor: string;
}

/** The chart as shown, for one house system and node type (see lib/natal/view.ts). */
export interface ChartSettings {
  houseSystem: HouseSystem;
  nodeType: NodeType;
}

export interface ChartView extends ChartSettings {
  planets: NatalPlanet[];
  aspects: NatalAspect[];
  nodes: { north: NodePosition; south: NodePosition; contacts: NodeContact[] };
  angles?: NatalAngles;
  houses?: NatalHouses;
  birthTimeKnown: boolean;
}

export interface ChartResponse {
  data?: NatalChart;
  error?: string;
  field?: TransitInputField;
  birthDateError?: BirthDateRangeError;
}

// ── Solar return against the birth chart ─────────────────────────────────────

/** An aspect from a solar return planet to a birth chart planet. */
export interface CrossAspect {
  id: string;
  returnPlanet: Planet;
  natalPlanet: Planet;
  aspect: Aspect;
}

/** What a solar return is compared with: the birth chart (every house system) and the cross-aspects. */
export interface SolarReturnComparison {
  natal: NatalChart;
  /** Return planets to natal planets, tightest first; the Sun to itself is left out (always exact). */
  aspects: CrossAspect[];
}

// ── Synastry: two birth charts compared ──────────────────────────────────────

/** The theme a synastry aspect is read under, as the page groups them (lib/synastry.ts). */
export type SynastryTheme = "attraction" | "communication" | "support" | "friction";

/** An aspect from a planet of the first person's chart to a planet of the second's. */
export interface SynastryAspect {
  id: string;
  /** The first person's planet. */
  planetA: Planet;
  /** The second person's planet. */
  planetB: Planet;
  aspect: Aspect;
  theme: SynastryTheme;
}

/**
 * A planet of one person's chart on an angle of the other's (lib/natal/angle-contacts.ts): conjunct or
 * opposite their Ascendant or Midheaven. Worked out in the browser from the two charts (#198).
 */
export interface SynastryAngleContact {
  id: string;
  /** Whose planet it is; the angle is the other person's. */
  owner: "a" | "b";
  planet: Planet;
  angle: "ascendant" | "midheaven";
  aspect: { type: "conjunction" | "opposition"; orb: number };
}

/** What /api/synastry returns: both birth charts (every house system) and the aspects between them. */
export interface SynastryReading {
  a: NatalChart;
  b: NatalChart;
  /** Tightest first. */
  aspects: SynastryAspect[];
}

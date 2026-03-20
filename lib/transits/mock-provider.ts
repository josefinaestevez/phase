/**
 * Mock transit provider — used as a fallback if the real ephemeris
 * provider fails, or for testing/development without calculation dependencies.
 *
 * Returns a fixed set of realistic-looking transits. Positions are not
 * calculated from the actual birth date or today's date.
 */
import type { TransitResult, BirthData } from "@/types";

export async function getMockTransits(
  _birthData: BirthData,
  today: Date = new Date()
): Promise<TransitResult> {
  return {
    provider: "mock",
    calculatedFor: today.toISOString().split("T")[0],
    natalPositions: [
      { planet: "Sun", longitude: 84.5, sign: "Gemini", degreeInSign: 24.5 },
      { planet: "Moon", longitude: 210.3, sign: "Scorpio", degreeInSign: 0.3 },
      { planet: "Mercury", longitude: 72.1, sign: "Gemini", degreeInSign: 12.1 },
      { planet: "Venus", longitude: 110.8, sign: "Cancer", degreeInSign: 20.8 },
      { planet: "Mars", longitude: 195.4, sign: "Libra", degreeInSign: 15.4 },
      { planet: "Jupiter", longitude: 30.6, sign: "Taurus", degreeInSign: 0.6 },
      { planet: "Saturn", longitude: 268.9, sign: "Sagittarius", degreeInSign: 28.9 },
    ],
    currentPositions: [
      { planet: "Sun", longitude: 0.5, sign: "Aries", degreeInSign: 0.5 },
      { planet: "Moon", longitude: 115.2, sign: "Cancer", degreeInSign: 25.2 },
      { planet: "Mercury", longitude: 355.8, sign: "Pisces", degreeInSign: 25.8 },
      { planet: "Venus", longitude: 44.1, sign: "Taurus", degreeInSign: 14.1 },
      { planet: "Mars", longitude: 84.3, sign: "Gemini", degreeInSign: 24.3 },
      { planet: "Jupiter", longitude: 84.0, sign: "Gemini", degreeInSign: 24.0 },
      { planet: "Saturn", longitude: 354.7, sign: "Pisces", degreeInSign: 24.7 },
      { planet: "Uranus", longitude: 54.5, sign: "Taurus", degreeInSign: 24.5 },
      { planet: "Neptune", longitude: 359.4, sign: "Pisces", degreeInSign: 29.4 },
      { planet: "Pluto", longitude: 301.8, sign: "Aquarius", degreeInSign: 1.8 },
    ],
    transits: [
      {
        id: "Jupiter-conjunction-Sun",
        transitPlanet: "Jupiter",
        natalPlanet: "Sun",
        aspect: { type: "conjunction", orb: 0.5 },
        intensity: "strong",
        label: "Jupiter conjunct natal Sun",
        description:
          "Jupiter is merging with your natal Sun — one of the most uplifting transits in the cycle. You may feel a genuine sense of expansion and confidence about who you are and where you are headed. This is a good window to take on something meaningful.",
        transitPosition: { planet: "Jupiter", longitude: 84.0, sign: "Gemini", degreeInSign: 24.0 },
        natalPosition: { planet: "Sun", longitude: 84.5, sign: "Gemini", degreeInSign: 24.5 },
      },
      {
        id: "Mars-conjunction-Sun",
        transitPlanet: "Mars",
        natalPlanet: "Sun",
        aspect: { type: "conjunction", orb: 0.2 },
        intensity: "strong",
        label: "Mars conjunct natal Sun",
        description:
          "Mars meets your natal Sun. Energy and willpower are amplified — you may feel more driven, more assertive, or more easily frustrated than usual. Channel this into something constructive.",
        transitPosition: { planet: "Mars", longitude: 84.3, sign: "Gemini", degreeInSign: 24.3 },
        natalPosition: { planet: "Sun", longitude: 84.5, sign: "Gemini", degreeInSign: 24.5 },
      },
      {
        id: "Saturn-square-Moon",
        transitPlanet: "Saturn",
        natalPlanet: "Moon",
        aspect: { type: "square", orb: 3.1 },
        intensity: "moderate",
        label: "Saturn square natal Moon",
        description:
          "Saturn creates friction with your natal Moon. Emotional comfort may feel harder to reach than usual — routines feel heavier, and familiar coping patterns may not be working as well. This is the kind of pressure that gradually builds healthier inner structures.",
        transitPosition: { planet: "Saturn", longitude: 354.7, sign: "Pisces", degreeInSign: 24.7 },
        natalPosition: { planet: "Moon", longitude: 210.3, sign: "Scorpio", degreeInSign: 0.3 },
      },
      {
        id: "Neptune-trine-Venus",
        transitPlanet: "Neptune",
        natalPlanet: "Venus",
        aspect: { type: "trine", orb: 5.0 },
        intensity: "mild",
        label: "Neptune trine natal Venus",
        description:
          "Neptune flows gently into your natal Venus. Relationships and creative pursuits may take on a softer, more idealistic quality. You might feel more romantically inclined or drawn to beauty and inspiration. Keep one foot on the ground.",
        transitPosition: { planet: "Neptune", longitude: 359.4, sign: "Pisces", degreeInSign: 29.4 },
        natalPosition: { planet: "Venus", longitude: 110.8, sign: "Cancer", degreeInSign: 20.8 },
      },
    ],
  };
}

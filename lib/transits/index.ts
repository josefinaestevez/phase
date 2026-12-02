/**
 * Transit service — the single entry point for all transit calculations.
 *
 * Expects input already validated at the API boundary. If the ephemeris
 * provider still throws, falls back to the mock provider; the result is
 * marked with provider: "mock" and the UI labels it as sample data.
 *
 * To swap in a different provider (e.g. an external API), replace the
 * call to getTransits() in this file without touching the UI layer.
 */
import type { BirthData, TransitResult } from "@/types";
import { getTransits } from "./ephemeris-provider";
import { getMockTransits } from "./mock-provider";

export async function fetchTransits(
  birthData: BirthData,
  today: Date = new Date()
): Promise<TransitResult> {
  try {
    return await getTransits(birthData, today);
  } catch (err) {
    console.error("[TransitService] Ephemeris provider failed, using mock:", err);
    return getMockTransits(birthData, today);
  }
}

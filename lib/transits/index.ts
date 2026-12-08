/**
 * Transit service: the single entry point for all transit calculations.
 *
 * Expects input already validated at the API boundary. A failed calculation throws, and the API
 * routes answer with an error the reader can retry.
 *
 * To swap in a different provider (e.g. an external API), replace the export in this file without
 * touching the UI layer.
 */
export { getTransits as fetchTransits } from "./ephemeris-provider";

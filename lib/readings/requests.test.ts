import { afterEach, describe, expect, it, vi } from "vitest";
import { birthDetailsKey, solarReturnId, solarReturnSnapshot } from "@/lib/journal";
import { computeSolarReturn } from "@/lib/solar-return";
import { checkBirthDetails, findSavedReturn, findSavedToday, requestTransits } from "./requests";

const latest = vi.hoisted(() => vi.fn());
const reading = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/readings", () => ({ findLatestReading: latest, getReading: reading }));

const details = { birthDate: "1990-01-01", birthPlace: "Lima", lat: -12, lon: -77 };
const answer = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
const offline = () => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

afterEach(() => vi.unstubAllGlobals());

describe("checkBirthDetails", () => {
  it("accepts, rejects a field, or fails", async () => {
    answer(200, { ok: true });
    expect(await checkBirthDetails(details, "en")).toEqual({ status: "ok" });
    answer(400, { field: "birthDate", birthDateError: "future" });
    expect(await checkBirthDetails(details, "en")).toEqual({
      status: "invalid",
      field: "birthDate",
      birthDateError: "future",
    });
    answer(500, {});
    expect(await checkBirthDetails(details, "en")).toEqual({ status: "failed" });
    offline();
    expect(await checkBirthDetails(details, "en")).toEqual({ status: "failed" });
  });
});

describe("requestTransits", () => {
  it("returns the result, a rejected field, or a failure", async () => {
    answer(200, { data: { transits: [] } });
    expect(await requestTransits(details)).toEqual({ status: "ok", result: { transits: [] } });
    answer(400, { field: "birthPlace" });
    expect(await requestTransits(details)).toEqual({ status: "invalid", field: "birthPlace" });
    answer(200, {});
    expect(await requestTransits(details)).toEqual({ status: "failed" });
    offline();
    expect(await requestTransits(details)).toEqual({ status: "failed" });
  });
});

describe("findSavedToday", () => {
  const stored = (calculatedFor: string, detailsKey = birthDetailsKey(details)) => ({
    id: "r",
    calculated_for: calculatedFor,
    reading: { version: 1, transits: [], natalPositions: [], birthTimeKnown: false, detailsKey },
  });

  it("returns today's reading for these details only", async () => {
    latest.mockResolvedValue(stored(new Date().toISOString()));
    expect(await findSavedToday("u", "p", details)).toMatchObject({ id: "r" });
    latest.mockResolvedValue(stored("2000-01-01T00:00:00Z"));
    expect(await findSavedToday("u", "p", details)).toBeNull();
    latest.mockResolvedValue(stored(new Date().toISOString(), "0".repeat(14)));
    expect(await findSavedToday("u", "p", details)).toBeNull();
    latest.mockResolvedValue(null);
    expect(await findSavedToday("u", "p", details)).toBeNull();
  });
});

describe("findSavedReturn", () => {
  it("reads the journal row this return would be saved under", async () => {
    const snapshot = solarReturnSnapshot(computeSolarReturn(details, 2026, null), details, null);
    reading.mockResolvedValue({ reading: JSON.parse(JSON.stringify(snapshot)), profileId: "p" });
    expect(await findSavedReturn("u", snapshot)).toMatchObject({
      profileId: "p",
      snapshot: { kind: "solar-return", year: 2026 },
    });
    expect(reading).toHaveBeenCalledWith("u", solarReturnId("u", snapshot), expect.any(AbortSignal));
    reading.mockResolvedValue(null);
    expect(await findSavedReturn("u", snapshot)).toBeNull();
    reading.mockResolvedValue({ reading: { kind: "solar-return" } });
    expect(await findSavedReturn("u", snapshot)).toBeNull();
  });
});

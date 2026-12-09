import { describe, expect, it } from "vitest";
import type { GeocodeResult } from "@/app/api/geocode/route";
import { placeDetails } from "./place-labels";

const place = (over: Partial<GeocodeResult>): GeocodeResult => ({
  placeId: 1,
  displayName: "Córdoba, Andalucía, España",
  lat: 37.88,
  lon: -4.77,
  ...over,
});

describe("placeDetails", () => {
  it("leaves results with different names as they are", () => {
    const places = [place({ displayName: "Paris, France" }), place({ placeId: 2, displayName: "Paris, Texas, USA" })];
    expect(placeDetails(places, "en")).toEqual(["France", "Texas, USA"]);
  });

  it("adds the kind of place when two results share a name", () => {
    const places = [place({ kind: "city" }), place({ placeId: 2, kind: "province" })];
    expect(placeDetails(places, "es")).toEqual(["Andalucía, España · Ciudad", "Andalucía, España · Provincia"]);
    expect(placeDetails(places, "en")[1]).toBe("Andalucía, España · Province");
  });

  it("falls back to coordinates when the kind is missing, unknown or shared", () => {
    const places = [place({ kind: "city" }), place({ placeId: 2, lat: 37.95, lon: -4.84, kind: "city" })];
    expect(placeDetails(places, "en")).toEqual([
      "Andalucía, España · 37.88, -4.77",
      "Andalucía, España · 37.95, -4.84",
    ]);
    expect(placeDetails([place({}), place({ placeId: 2, kind: "weird" })], "en")[0]).toContain("37.88, -4.77");
  });
});

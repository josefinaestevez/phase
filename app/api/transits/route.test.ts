import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import type { TransitResponse } from "@/types";

it.each([
  [{ birthDate: "0099-01-01" }, "birthDate"],
  [{ birthTime: "24:00" }, "birthTime"],
  [{ lat: 10 }, "birthPlace"],
])("returns a stable validation field for %j", async (invalid, field) => {
  const response = await POST(
    new NextRequest("http://localhost/api/transits", {
      method: "POST",
      body: JSON.stringify({ birthDate: "1990-06-15", birthPlace: "Buenos Aires", ...invalid }),
    })
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ field, error: expect.any(String) });
});

it("rejects a future birth date with a localized field error", async () => {
  const response = await POST(
    new NextRequest("http://localhost/api/transits", {
      method: "POST",
      body: JSON.stringify({ birthDate: "2999-01-01", birthPlace: "Buenos Aires", language: "es" }),
    })
  );
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: "La fecha de nacimiento no puede ser posterior a hoy en el lugar de nacimiento.",
    field: "birthDate",
    birthDateError: "future",
  });
});

it.each([
  ["1980-02-19", "Sun", "Aquarius"],
  ["1981-04-17", "Venus", "Aries"],
])("keeps the natal position below 30° (%s, %s)", async (birthDate, planet, sign) => {
  const response = await POST(
    new NextRequest("http://localhost/api/transits", {
      method: "POST",
      body: JSON.stringify({ birthDate, birthPlace: "x", lat: 0, lon: 0 }),
    })
  );
  expect(response.status).toBe(200);
  const { data }: TransitResponse = await response.json();
  expect(data?.provider).toBe("ephemeris");
  const position = data?.natalPositions.find((position) => position.planet === planet);
  expect(position?.sign).toBe(sign);
  expect(position?.degreeInSign).toBeGreaterThanOrEqual(29);
  expect(position?.degreeInSign).toBeLessThan(30);
});

describe("with the clock fixed at 2026-06-21T12:00:00Z", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-21T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns the day's transits against the natal chart", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/transits", {
        method: "POST",
        body: JSON.stringify({
          birthDate: "1990-06-15",
          birthPlace: "Buenos Aires, Argentina",
          birthTime: "14:30",
          lat: -34.6037,
          lon: -58.3816,
        }),
      })
    );
    expect(response.status).toBe(200);
    const body: TransitResponse = await response.json();
    expect(Object.keys(body)).toEqual(["data"]);
    const data = body.data!;

    expect(data.provider).toBe("ephemeris");
    expect(data.calculatedFor).toBe("2026-06-21T12:00:00.000Z");
    expect(data.natalPositions.map(({ planet }) => planet)).toEqual([
      "Sun",
      "Moon",
      "Mercury",
      "Venus",
      "Mars",
      "Jupiter",
      "Saturn",
    ]);
    expect(data.currentPositions).toHaveLength(10);
    for (const position of [...data.natalPositions, ...data.currentPositions]) {
      expect(position).toEqual({
        planet: expect.any(String),
        longitude: expect.any(Number),
        sign: expect.any(String),
        degreeInSign: expect.any(Number),
      });
    }
    const natalSun = data.natalPositions.find(({ planet }) => planet === "Sun");
    expect(natalSun?.sign).toBe("Gemini");
    expect(natalSun?.degreeInSign).toBeCloseTo(24.35, 1);
    expect(data.currentPositions.find(({ planet }) => planet === "Sun")?.sign).toBe("Cancer");

    expect(data.transits.length).toBeGreaterThan(0);
    for (const transit of data.transits) {
      expect(Object.keys(transit).sort()).toEqual([
        "aspect",
        "description",
        "id",
        "intensity",
        "label",
        "natalPlanet",
        "natalPosition",
        "transitPlanet",
        "transitPosition",
      ]);
      expect(transit.description).not.toBe("");
    }
    const plutoTrine = data.transits.find(({ id }) => id === "Pluto-trine-Mercury");
    expect(plutoTrine).toMatchObject({
      transitPlanet: "Pluto",
      natalPlanet: "Mercury",
      label: "Pluto trine natal Mercury",
      aspect: { type: "trine" },
      intensity: "strong",
    });
    expect(plutoTrine?.aspect.orb).toBeCloseTo(1, 1);
    expect(data.transits.map(({ id }) => id)).toContain("Mercury-opposition-Saturn");
  });
});

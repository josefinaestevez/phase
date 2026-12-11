import { describe, expect, it } from "vitest";
import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/solar-return", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const valid = {
  birthDate: "1990-06-15",
  birthPlace: "Buenos Aires, Argentina",
  birthTime: "08:15",
  lat: -34.6037,
  lon: -58.3816,
};

describe("POST /api/solar-return", () => {
  it("rejects malformed bodies and invalid birth details", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ ...valid, birthDate: "1990-02-30" })).status).toBe(400);
  });

  it.each([
    ["a fractional year", { year: 2026.5 }],
    ["a year too far ahead", { year: 3000 }],
    ["the birth year itself", { year: 1990 }],
    ["a year before birth", { year: 1850 }],
    ["only one return coordinate", { returnLat: 40 }],
    ["an out-of-range coordinate", { returnLat: 95, returnLon: 0 }],
  ])("rejects %s", async (_case, extra) => {
    const res = await post({ ...valid, ...extra });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(expect.objectContaining({ error: expect.stringMatching(/\S/) }));
  });

  it("answers errors in Spanish when asked", async () => {
    const res = await post({ ...valid, year: 3000, language: "es" });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/El año debe ser/);
    expect(body.field).toBe("birthDate");
  });

  it("marks the chart approximate when the birth time is unknown", async () => {
    const { data } = await (await post({ ...valid, birthTime: undefined, year: 2026 })).json();
    expect(data.approximate).toBe(true);
    expect(data.chart.birthTimeKnown).toBe(false);
  });

  it("calculates the return for a year, at the birthplace by default", async () => {
    const res = await post({ ...valid, year: 2026 });
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.year).toBe(2026);
    expect(data.timezone).toBe("America/Argentina/Buenos_Aires");
    expect(data.approximate).toBe(false);
    expect(data.chart.houses.placidus.cusps).toHaveLength(12);
  });

  it("compares the return with the birth chart", async () => {
    const { data } = await (await post({ ...valid, year: 2026 })).json();
    expect(data.comparison.natal.calculatedFor).toBe("1990-06-15T11:15:00.000Z");
    expect(data.comparison.natal.houses.placidus.cusps).toHaveLength(12);
    expect(data.comparison.aspects.length).toBeGreaterThan(0);
    expect(data.comparison.aspects[0]).toEqual(
      expect.objectContaining({ returnPlanet: expect.any(String), natalPlanet: expect.any(String) })
    );
  });

  it("casts the chart for the place given, and defaults the year", async () => {
    const res = await post({ ...valid, returnLat: 40.4168, returnLon: -3.7038 });
    const { data } = await res.json();
    expect(data.timezone).toBe("Europe/Madrid");
    expect(data.year).toBeGreaterThanOrEqual(new Date().getUTCFullYear() - 1);
  });
});

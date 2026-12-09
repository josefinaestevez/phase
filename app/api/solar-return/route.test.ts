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
    ["a year before 1800", { year: 1700 }],
    ["only one return coordinate", { returnLat: 40 }],
    ["an out-of-range coordinate", { returnLat: 95, returnLon: 0 }],
  ])("rejects %s", async (_case, extra) => {
    const res = await post({ ...valid, ...extra });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.stringMatching(/\S/) });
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

  it("casts the chart for the place given, and defaults the year", async () => {
    const res = await post({ ...valid, returnLat: 40.4168, returnLon: -3.7038 });
    const { data } = await res.json();
    expect(data.timezone).toBe("Europe/Madrid");
    expect(data.year).toBeGreaterThanOrEqual(new Date().getUTCFullYear() - 1);
  });
});

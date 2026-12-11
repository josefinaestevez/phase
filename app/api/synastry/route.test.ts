import { describe, expect, it } from "vitest";
import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/synastry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const ana = { birthDate: "1985-07-09", birthPlace: "Buenos Aires", birthTime: "15:20", lat: -34.6037, lon: -58.3816 };
const leo = { birthDate: "1990-06-15", birthPlace: "Paris", lat: 48.8566, lon: 2.3522 };

describe("POST /api/synastry", () => {
  it("answers both charts and the aspects between them", async () => {
    const res = await post({ a: ana, b: leo });
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.a.planets).toHaveLength(10);
    expect(data.a.angles).toBeDefined();
    expect(data.b.birthTimeKnown).toBe(false);
    expect(data.aspects.length).toBeGreaterThan(0);
    expect(data.aspects[0]).toEqual({
      id: expect.stringMatching(/^a-\w+-\w+-b-\w+$/),
      planetA: expect.any(String),
      planetB: expect.any(String),
      aspect: { type: expect.any(String), orb: expect.any(Number) },
      theme: expect.stringMatching(/^(attraction|communication|support|friction)$/),
    });
  });

  it("rejects malformed bodies", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ a: ana })).status).toBe(400);
  });

  it("names whose details were rejected", async () => {
    const res = await post({ a: { ...ana, birthDate: "1990-02-30" }, b: leo });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ field: "birthDate", person: "a" });
    const second = await post({ a: ana, b: { ...leo, lat: 95 } });
    expect(await second.json()).toMatchObject({ field: "birthPlace", person: "b" });
  });
});

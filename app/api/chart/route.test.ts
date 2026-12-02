import { describe, expect, it } from "vitest";
import type { ChartResponse } from "@/types";
import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const valid = {
  birthDate: "1990-03-25",
  birthPlace: "Berlin, Germany",
  birthTime: "03:30",
  lat: 52.52,
  lon: 13.405,
};

describe("POST /api/chart", () => {
  it("rejects malformed and invalid bodies", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ ...valid, birthDate: "1990-02-30" })).status).toBe(400);
  });

  it("returns the chart with houses when the birth time and place are known", async () => {
    const res = await post(valid);
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as ChartResponse;
    expect(data?.calculatedFor).toBe("1990-03-25T01:30:00.000Z");
    expect(data?.houses?.placidus.system).toBe("placidus");
    expect(data?.planets).toHaveLength(10);
  });

  it("leaves out houses and angles without a birth time", async () => {
    const { data } = (await (await post({ ...valid, birthTime: undefined })).json()) as ChartResponse;
    expect(data?.birthTimeKnown).toBe(false);
    expect(data?.houses).toBeUndefined();
    expect(data?.angles).toBeUndefined();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const request = (ip: string) =>
  new NextRequest("http://localhost/api/geocode?q=Buenos%20Aires", {
    headers: { "x-real-ip": ip },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/geocode", () => {
  it("shares one upstream lookup between concurrent identical searches", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json([{ place_id: 1, display_name: "Buenos Aires", lat: "-34.6", lon: "-58.4" }])
    );
    vi.stubGlobal("fetch", fetchMock);

    const responses = await Promise.all([GET(request("1.1.1.1")), GET(request("2.2.2.2"))]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([
        { placeId: 1, displayName: "Buenos Aires", lat: -34.6, lon: -58.4 },
      ]);
    }
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const request = (ip: string) =>
  new NextRequest("http://localhost/api/geocode?q=Buenos%20Aires", {
    headers: { "x-real-ip": ip },
  });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GET /api/geocode", () => {
  it("shares one upstream lookup between concurrent identical searches", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        results: [
          {
            id: 1,
            name: "Buenos Aires",
            admin1: "Buenos Aires F.D.",
            country: "Argentina",
            latitude: -34.6,
            longitude: -58.4,
          },
        ],
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const responses = await Promise.all([GET(request("1.1.1.1")), GET(request("2.2.2.2"))]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([
        { placeId: 1, displayName: "Buenos Aires, Buenos Aires F.D., Argentina", lat: -34.6, lon: -58.4 },
      ]);
    }
  });

  it("gives up on a hung upstream, and lets the same search try again", async () => {
    vi.resetModules();
    const { GET } = await import("./route");
    vi.useFakeTimers();
    const timeout = new AbortController();
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValueOnce(timeout.signal);
    const fetchMock = vi.fn(
      (_url: URL, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const hung = GET(request("3.3.3.3"));
    // The rate limit check is async, so let it settle before the upstream call starts.
    await vi.advanceTimersByTimeAsync(0);
    expect(timeoutSpy).toHaveBeenCalledWith(8_000);
    timeout.abort(new DOMException("timed out", "TimeoutError"));
    expect((await hung).status).toBe(502);

    fetchMock.mockImplementationOnce(async () => Response.json({}));
    const again = GET(request("3.3.3.3"));
    expect(await (await again).json()).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    timeoutSpy.mockRestore();
  });

  it("requests and caches localized names separately for the same query", async () => {
    vi.resetModules();
    const { GET } = await import("./route");
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (url: URL) => {
      const language = new URL(url).searchParams.get("language");
      const name = language === "es" ? "Londres" : "London";
      return Response.json({ results: [{ id: 2, name, latitude: 51.5, longitude: -0.1 }] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const london = (language: string) => new NextRequest(`http://localhost/api/geocode?q=London&language=${language}`);

    for (const [language, displayName] of [
      ["en", "London"],
      ["es", "Londres"],
    ]) {
      expect(await (await GET(london(language))).json()).toEqual([{ placeId: 2, displayName, lat: 51.5, lon: -0.1 }]);
    }

    expect(await (await GET(london("es"))).json()).toEqual([
      { placeId: 2, displayName: "Londres", lat: 51.5, lon: -0.1 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("adds coordinates to places that would read the same", async () => {
    vi.resetModules();
    const { GET } = await import("./route");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          results: [
            { id: 1, name: "San José", admin1: "Alajuela", country: "Costa Rica", latitude: 10.0, longitude: -84.2 },
            { id: 2, name: "San José", admin1: "Alajuela", country: "Costa Rica", latitude: 10.4, longitude: -84.5 },
            { id: 3, name: "San José", admin1: "San José", country: "Costa Rica", latitude: 9.93, longitude: -84.08 },
          ],
        })
      )
    );
    const res = await GET(
      new NextRequest("http://localhost/api/geocode?q=San%20Jose", { headers: { "x-real-ip": "7.7.7.7" } })
    );
    expect((await res.json()).map((place: { displayName: string }) => place.displayName)).toEqual([
      "San José, Alajuela, Costa Rica (10.00, -84.20)",
      "San José, Alajuela, Costa Rica (10.40, -84.50)",
      "San José, Costa Rica",
    ]);
  });
});

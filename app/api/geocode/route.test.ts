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
      Response.json([{ place_id: 1, display_name: "Buenos Aires", lat: "-34.6", lon: "-58.4" }])
    );
    vi.stubGlobal("fetch", fetchMock);

    const responses = await Promise.all([GET(request("1.1.1.1")), GET(request("2.2.2.2"))]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([{ placeId: 1, displayName: "Buenos Aires", lat: -34.6, lon: -58.4 }]);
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
    expect(timeoutSpy).toHaveBeenCalledWith(8_000);
    timeout.abort(new DOMException("timed out", "TimeoutError"));
    expect((await hung).status).toBe(502);

    fetchMock.mockImplementationOnce(async () => Response.json([]));
    const again = GET(request("3.3.3.3"));
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await again).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    timeoutSpy.mockRestore();
  });

  it("requests and caches localized names separately for the same query", async () => {
    vi.resetModules();
    const { GET } = await import("./route");
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (_url: URL, init: RequestInit) => {
      const language = new Headers(init.headers).get("Accept-Language");
      const display_name = language === "es" ? "Londres" : "London";
      return Response.json([{ place_id: 2, display_name, lat: "51.5", lon: "-0.1" }]);
    });
    vi.stubGlobal("fetch", fetchMock);
    const london = (language: string) => new NextRequest(`http://localhost/api/geocode?q=London&language=${language}`);

    for (const [language, displayName] of [
      ["en", "London"],
      ["es", "Londres"],
    ]) {
      const pending = GET(london(language));
      await vi.advanceTimersByTimeAsync(1_000);
      expect(await (await pending).json()).toEqual([{ placeId: 2, displayName, lat: 51.5, lon: -0.1 }]);
    }

    expect(await (await GET(london("es"))).json()).toEqual([
      { placeId: 2, displayName: "Londres", lat: 51.5, lon: -0.1 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

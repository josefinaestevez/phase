import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  config: { value: null as { url: string; publishableKey: string } | null },
  createServerClient: vi.fn(),
  exchangeCodeForSession: vi.fn(),
}));

vi.mock("@/lib/supabase/config", () => ({
  get supabaseConfig() {
    return mocks.config.value;
  },
}));
vi.mock("@supabase/ssr", () => ({ createServerClient: mocks.createServerClient }));

import { GET } from "./route";

function request(query = "") {
  return new NextRequest(`https://phase.example/auth/callback${query}`, {
    headers: { Cookie: 'sb-phase-project-auth-token-code-verifier="verifier"' },
  });
}

describe("auth callback", () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    mocks.config.value = { url: "https://phase-project.example", publishableKey: "test-key" };
    const { createServerClient: realCreateServerClient } =
      await vi.importActual<typeof import("@supabase/ssr")>("@supabase/ssr");
    mocks.createServerClient.mockImplementation(realCreateServerClient);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("uses the request's verifier cookie and sends the session on a private same-origin redirect", async () => {
    mocks.createServerClient.mockImplementation((_url, _key, { cookies }) => ({
      auth: {
        async exchangeCodeForSession(code: string) {
          expect(code).toBe("test-code");
          expect(cookies.getAll()).toContainEqual({
            name: "sb-phase-project-auth-token-code-verifier",
            value: '"verifier"',
          });
          cookies.setAll([{ name: "sb-test-auth-token", value: "session", options: { path: "/" } }], {});
          return { error: null };
        },
      },
    }));

    const response = await GET(request("?code=test-code&next=https%3A%2F%2Fother.example"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.cookies.get("sb-test-auth-token")?.value).toBe("session");
  });

  describe("return path", () => {
    beforeEach(() => {
      mocks.createServerClient.mockImplementation(() => ({
        auth: { exchangeCodeForSession: mocks.exchangeCodeForSession },
      }));
      mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
    });

    it.each([
      ["/transits", "/transits"],
      ["/chart?date=2026-01-01&time=10%3A00", "/chart?date=2026-01-01&time=10%3A00"],
      ["/journal/42?tab=1#top", "/journal/42?tab=1#top"],
      ["/chart?city=Bogot\u00e1", "/chart?city=Bogot%C3%A1"],
    ])("returns to %s after a successful exchange", async (next, location) => {
      const response = await GET(request(`?code=test-code&next=${encodeURIComponent(next)}`));
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(location);
      expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith("test-code");
    });

    // Raw query strings, so literal and percent-encoded payloads are both covered.
    it.each([
      "//evil.com",
      "///evil.com",
      "/\\evil.com",
      "%2F%2Fevil.com",
      "%2F%5Cevil.com",
      "/%5C/evil.com",
      "/%09/evil.com",
      "/%0A/evil.com",
      "%09//evil.com",
      "%20//evil.com",
      "/.//evil.com",
      "/%2e%2e//evil.com",
      "https://evil.com",
      "https%3A%2F%2Fevil.com",
      "javascript:alert(1)",
      "evil.com",
      "",
    ])("goes home instead of following the unsafe next %s", async (next) => {
      const response = await GET(request(`?code=test-code&next=${next}`));
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("/");
    });

    it("goes back to the sign-in page when signing in for a private page fails", async () => {
      mocks.exchangeCodeForSession.mockResolvedValueOnce({ error: new Error("expired verifier") });
      const failed = await GET(request("?code=test-code&next=%2Fjournal%2Fabc%3Fpage%3D2"));
      expect(failed.headers.get("location")).toBe("/sign-in?next=%2Fjournal%2Fabc%3Fpage%3D2&auth_error=1");

      const cancelled = await GET(request("?next=%2Fsign-in%3Fnext%3D%252Fmy-data"));
      expect(cancelled.headers.get("location")).toBe("/sign-in?next=%2Fmy-data&auth_error=1");

      mocks.config.value = null;
      const unconfigured = await GET(request("?code=test-code&next=%2Fjournal"));
      expect(unconfigured.headers.get("location")).toBe("/?auth_error=1");
    });

    it("uses the first next when the parameter is repeated", async () => {
      const response = await GET(request("?code=test-code&next=//evil.com&next=/chart"));
      expect(response.headers.get("location")).toBe("/");
    });

    it("ignores next when the exchange fails, is rejected or has no code", async () => {
      mocks.exchangeCodeForSession
        .mockResolvedValueOnce({ error: new Error("expired verifier") })
        .mockRejectedValueOnce(new Error("network"));

      const responses = [
        await GET(request("?code=test-code&next=/transits")),
        await GET(request("?code=test-code&next=/transits")),
        await GET(request("?next=/transits")),
      ];
      for (const response of responses) {
        expect(response.headers.get("location")).toBe("/?auth_error=1");
      }
    });
  });

  it("does not contact Supabase when there is no code or auth is unconfigured", async () => {
    const noCode = await GET(request("?error_description=private"));
    mocks.config.value = null;
    const noConfig = await GET(request("?code=test-code"));

    for (const response of [noCode, noConfig]) {
      expect(response.headers.get("location")).toBe("/?auth_error=1");
    }
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });

  it("shows a generic failure for a rejected or unavailable exchange", async () => {
    mocks.exchangeCodeForSession
      .mockResolvedValueOnce({ error: new Error("expired verifier") })
      .mockRejectedValueOnce(new Error("network"));

    for (const response of [await GET(request("?code=test-code")), await GET(request("?code=test-code"))]) {
      expect(response.headers.get("location")).toBe("/?auth_error=1");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("passes Secure, SameSite=Lax cookie options to Supabase on HTTPS", async () => {
    let capturedCookieOptions: unknown;
    mocks.config.value = { url: "https://test.supabase.co", publishableKey: "sb_publishable_fixture" };
    mocks.createServerClient.mockImplementation((_url, _key, options) => {
      capturedCookieOptions = options.cookieOptions;
      return {
        auth: {
          async exchangeCodeForSession() {
            return { error: null };
          },
        },
      };
    });

    const response = await GET(request("?code=test-code"));
    expect(response.headers.get("location")).toBe("/");
    expect(capturedCookieOptions).toMatchObject({ secure: true });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("does not set Secure on local loopback HTTP", async () => {
    let capturedCookieOptions: unknown;
    mocks.config.value = { url: "http://localhost:3000", publishableKey: "sb_publishable_fixture" };
    mocks.createServerClient.mockImplementation((_url, _key, options) => {
      capturedCookieOptions = options.cookieOptions;
      return {
        auth: {
          async exchangeCodeForSession() {
            return { error: null };
          },
        },
      };
    });

    const localRequest = new NextRequest("http://localhost:3000/auth/callback?code=test-code", {
      headers: { Cookie: 'sb-phase-project-auth-token-code-verifier="verifier"' },
    });
    const response = await GET(localRequest);
    expect(response.headers.get("location")).toBe("/");
    expect(capturedCookieOptions).toMatchObject({ secure: false });
  });
});

import { describe, expect, it } from "vitest";
import { authCallbackUrl, returnPath, safeRedirectPath } from "./safe-redirect";

describe("safeRedirectPath", () => {
  it.each(["/", "/transits", "/chart?date=2026-01-01", "/journal/abc?tab=1#top", "/%2F%2Fevil.com", "/%5Cevil.com"])(
    "keeps the same-origin path %s",
    (path) => {
      expect(safeRedirectPath(path)).toBe(path);
    }
  );

  it("normalizes dot segments that stay on the site", () => {
    expect(safeRedirectPath("/a/../chart")).toBe("/chart");
  });

  it.each([
    null,
    undefined,
    "",
    "chart",
    "https://evil.com",
    "javascript:alert(1)",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    " //evil.com",
    "/.//evil.com",
    "/..//evil.com",
    "/%2e//evil.com",
    "/%2e%2e//evil.com",
    "//[",
  ])("falls back to / for %j", (next) => {
    expect(safeRedirectPath(next)).toBe("/");
  });
});

describe("returnPath", () => {
  it("keeps the path and query of the page", () => {
    expect(returnPath({ pathname: "/chart", search: "?date=2026-01-01&lang=es" })).toBe(
      "/chart?date=2026-01-01&lang=es"
    );
    expect(returnPath({ pathname: "/transits", search: "" })).toBe("/transits");
  });

  it("drops the parameters that open the sign-in dialog", () => {
    expect(returnPath({ pathname: "/", search: "?auth_error=1" })).toBe("/");
    expect(returnPath({ pathname: "/chart", search: "?recover=1&date=x&auth_error=1" })).toBe("/chart?date=x");
  });
});

describe("authCallbackUrl", () => {
  const origin = "https://phase.example";

  it("returns to the given page through the callback", () => {
    const url = new URL(authCallbackUrl(origin, "/transits"));
    expect(url.origin).toBe(origin);
    expect(url.pathname).toBe("/auth/callback");
    expect(url.searchParams.get("next")).toBe("/transits");
  });

  it("keeps the query string of the page", () => {
    const url = new URL(authCallbackUrl(origin, "/chart?date=2026-01-01&time=10:00"));
    expect(url.searchParams.get("next")).toBe("/chart?date=2026-01-01&time=10:00");
    expect([...url.searchParams.keys()]).toEqual(["next"]);
  });

  it.each([null, "/", "//evil.com", "https://evil.com"])("omits next for %j", (returnTo) => {
    expect(authCallbackUrl(origin, returnTo)).toBe(`${origin}/auth/callback`);
  });
});

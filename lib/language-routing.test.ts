import { describe, expect, it } from "vitest";
import { routeLanguage, type LanguageRequest } from "./language-routing";

const route = (request: Partial<LanguageRequest> & { pathname: string }) =>
  routeLanguage({ search: "", method: "GET", ...request });

describe("routeLanguage", () => {
  it.each([
    ["/es", "/"],
    ["/es/chart", "/chart"],
    ["/es/glossary/opengraph-image", "/glossary/opengraph-image"],
  ])("serves %s from %s in Spanish", (pathname, path) => {
    expect(route({ pathname, cookie: "es" })).toEqual({ type: "rewrite", path, language: "es" });
  });

  it("serves the Spanish address in Spanish whatever the saved preference, and saves Spanish", () => {
    expect(route({ pathname: "/es/chart", cookie: "en", acceptLanguage: "en-US" })).toEqual({
      type: "rewrite",
      path: "/chart",
      language: "es",
      save: "es",
    });
    expect(route({ pathname: "/es/chart" })).toMatchObject({ save: "es" });
    expect(route({ pathname: "/es/chart", method: "POST" })).not.toHaveProperty("save");
  });

  it("sends pages with one address from /es to that address", () => {
    expect(route({ pathname: "/es/journal", search: "?a=1" })).toEqual({
      type: "redirect",
      location: "/journal?a=1",
      status: 307,
    });
  });

  it("serves a public page in English to a visitor with no preference, such as a crawler", () => {
    expect(route({ pathname: "/chart" })).toEqual({ type: "next", language: "en" });
    expect(route({ pathname: "/chart", acceptLanguage: "en-US,en;q=0.9,es;q=0.5" })).toEqual({
      type: "next",
      language: "en",
    });
  });

  it.each([
    [{ cookie: "es" }],
    [{ acceptLanguage: "es-AR,es;q=0.9,en;q=0.5" }],
    [{ cookie: "es", acceptLanguage: "en-US" }],
  ])("sends a visitor who prefers Spanish (%j) to the Spanish address", (preference) => {
    expect(route({ pathname: "/transits", search: "?x=1", ...preference })).toEqual({
      type: "redirect",
      location: "/es/transits?x=1",
      status: 307,
    });
    expect(route({ pathname: "/", ...preference })).toMatchObject({ location: "/es" });
  });

  it("lets a saved English choice win over a Spanish browser", () => {
    expect(route({ pathname: "/chart", cookie: "en", acceptLanguage: "es" })).toEqual({ type: "next", language: "en" });
  });

  it("never redirects server actions or the share image", () => {
    expect(route({ pathname: "/chart", method: "POST", cookie: "es" })).toEqual({ type: "next", language: "en" });
    expect(route({ pathname: "/glossary/opengraph-image", cookie: "es" })).toEqual({ type: "next", language: "en" });
  });

  it("leaves pages with one address to the saved preference", () => {
    expect(route({ pathname: "/journal", cookie: "es" })).toEqual({ type: "next", language: null });
    expect(route({ pathname: "/no-such-page", acceptLanguage: "es" })).toEqual({ type: "next", language: null });
  });

  it.each([
    ["/chart", "?lang=es", "/es/chart"],
    ["/", "?lang=es", "/es"],
    ["/glossary", "?lang=es&ref=x", "/es/glossary?ref=x"],
    ["/es/chart", "?lang=en", "/chart"],
    ["/transits", "?lang=en", "/transits"],
  ])("moves the old link %s%s to %s for good", (pathname, search, location) => {
    const save = location.startsWith("/es") ? "es" : "en";
    expect(route({ pathname, search })).toEqual({ type: "redirect", location, status: 308, save });
    expect(route({ pathname, search, cookie: save })).toEqual({ type: "redirect", location, status: 308 });
  });

  it("ignores an unknown ?lang= value", () => {
    expect(route({ pathname: "/chart", search: "?lang=fr" })).toEqual({ type: "next", language: "en" });
  });
});

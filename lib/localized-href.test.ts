import { describe, expect, it } from "vitest";
import {
  isLocalizedPath,
  languageAlternates,
  localizedHref,
  pathWithoutLanguage,
  splitLanguage,
} from "./localized-href";

describe("localizedHref", () => {
  it.each([
    ["/", "es", "/es"],
    ["/chart", "es", "/es/chart"],
    ["/glossary#orb", "es", "/es/glossary#orb"],
    ["/?recover=1", "es", "/es?recover=1"],
    ["/transits?date=2026-01-01#top", "es", "/es/transits?date=2026-01-01#top"],
    ["/glossary/opengraph-image", "es", "/es/glossary/opengraph-image"],
    ["/chart", "en", "/chart"],
    ["/es/chart", "en", "/chart"],
    ["/es", "en", "/"],
    ["/es/chart", "es", "/es/chart"],
  ] as const)("gives %s in %s as %s", (href, language, expected) => {
    expect(localizedHref(href, language)).toBe(expected);
  });

  it.each(["/journal", "/my-data", "/feedback", "/api/chart", "/auth/callback", "https://example.com/chart", "//x"])(
    "leaves %s, which has one address, unchanged",
    (href) => {
      expect(localizedHref(href, "es")).toBe(href);
    }
  );
});

describe("splitLanguage", () => {
  it.each([
    ["/es", { language: "es", path: "/" }],
    ["/es/", { language: "es", path: "/" }],
    ["/es/chart", { language: "es", path: "/chart" }],
    ["/chart", { language: null, path: "/chart" }],
    ["/espanol", { language: null, path: "/espanol" }],
  ] as const)("splits %s", (pathname, expected) => {
    expect(splitLanguage(pathname)).toEqual(expected);
  });

  it("gives the path without its language", () => {
    expect(pathWithoutLanguage("/es/solar-return")).toBe("/solar-return");
    expect(pathWithoutLanguage("/solar-return")).toBe("/solar-return");
  });
});

describe("isLocalizedPath", () => {
  it.each([
    ["/", true],
    ["/glossary", true],
    ["/glossary/opengraph-image", true],
    ["/journal", false],
    ["/chart/extra", false],
  ])("%s: %s", (path, expected) => {
    expect(isLocalizedPath(path)).toBe(expected);
  });
});

describe("languageAlternates", () => {
  it("names the page's own address as canonical, and both languages with English as the default", () => {
    expect(languageAlternates("/chart", "es")).toEqual({
      canonical: "/es/chart",
      languages: { en: "/chart", es: "/es/chart", "x-default": "/chart" },
    });
    expect(languageAlternates("/", "en")).toEqual({
      canonical: "/",
      languages: { en: "/", es: "/es", "x-default": "/" },
    });
  });
});

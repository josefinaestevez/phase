import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Language } from "./language";

const request = vi.hoisted(() => ({ language: "en" as Language }));
vi.mock("./request-language", () => ({
  getRequestLanguage: async () => ({ language: request.language, hasPreference: false }),
}));

const { pageMetadata } = await import("./page-metadata");

beforeEach(() => {
  request.language = "en";
});

describe("pageMetadata", () => {
  it.each([
    ["en", "/chart"],
    ["es", "/es/chart"],
  ] as const)("gives a public page in %s its own canonical address and both languages", async (language, canonical) => {
    request.language = language;
    const metadata = await pageMetadata(() => "Chart", false, { canonical: "/chart" })();
    expect(metadata.alternates).toEqual({
      canonical,
      languages: { en: "/chart", es: "/es/chart", "x-default": "/chart" },
    });
    expect(metadata.robots).toBeUndefined();
  });

  it("points the Spanish page's share image to its Spanish address", async () => {
    request.language = "es";
    const metadata = await pageMetadata(() => "Glosario", false, {
      canonical: "/glossary",
      image: "/glossary/opengraph-image",
    })();
    expect(metadata.openGraph?.images).toEqual([expect.objectContaining({ url: "/es/glossary/opengraph-image" })]);
  });

  it("gives private pages no alternates and keeps them out of search", async () => {
    const metadata = await pageMetadata(() => "Journal", true)();
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});

import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "./glossary";
import { glossaryData, websiteData } from "./structured-data";

describe("structured data", () => {
  it("describes the site", () => {
    expect(websiteData("es", "https://phase.example")).toMatchObject({
      "@type": "WebSite",
      url: "https://phase.example/es",
      inLanguage: "es",
    });
  });

  it.each([
    ["en", "https://phase.example/", "https://phase.example/glossary"],
    ["es", "https://phase.example/es", "https://phase.example/es/glossary"],
  ] as const)("gives the %s pages their own address", (language, home, glossary) => {
    expect(websiteData(language, "https://phase.example")).toMatchObject({ url: home, inLanguage: language });
    const data = glossaryData(language, "https://phase.example");
    expect(data).toMatchObject({ url: glossary, inLanguage: language });
    for (const term of data.hasDefinedTerm) expect(term.url.startsWith(`${glossary}#`)).toBe(true);
  });

  it.each(["en", "es"] as const)("lists every glossary term with its own link (%s)", (language) => {
    const terms = glossaryData(language, "https://phase.example").hasDefinedTerm;
    expect(terms).toHaveLength(GLOSSARY_TERMS.length);
    expect(new Set(terms.map((term) => term.url)).size).toBe(terms.length);
    for (const term of terms) {
      expect(term.url).toMatch(/^https:\/\/phase\.example\/(es\/)?glossary#\S+$/);
      expect(term.name && term.description).toBeTruthy();
    }
  });
});

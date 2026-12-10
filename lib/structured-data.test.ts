import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "./glossary";
import { glossaryData, websiteData } from "./structured-data";

describe("structured data", () => {
  it("describes the site", () => {
    expect(websiteData("es", "https://phase.example")).toMatchObject({
      "@type": "WebSite",
      url: "https://phase.example/",
      inLanguage: "es",
    });
  });

  it.each(["en", "es"] as const)("lists every glossary term with its own link (%s)", (language) => {
    const terms = glossaryData(language, "https://phase.example").hasDefinedTerm;
    expect(terms).toHaveLength(GLOSSARY_TERMS.length);
    expect(new Set(terms.map((term) => term.url)).size).toBe(terms.length);
    for (const term of terms) {
      expect(term.url).toMatch(/^https:\/\/phase\.example\/glossary#\S+$/);
      expect(term.name && term.description).toBeTruthy();
    }
  });
});

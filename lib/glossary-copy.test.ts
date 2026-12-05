import { describe, expect, it } from "vitest";
import { glossaryCopy } from "./glossary-copy";

describe("glossaryCopy", () => {
  it("counts all terms, or the matching ones", () => {
    expect(glossaryCopy.en.total(57)).toBe("57 terms");
    expect(glossaryCopy.en.matches(1, 57)).toBe("1 of 57 terms matches");
    expect(glossaryCopy.en.matches(57, 57)).toBe("57 of 57 terms match");
    expect(glossaryCopy.es.total(57)).toBe("57 términos");
    expect(glossaryCopy.es.matches(1, 57)).toBe("1 de 57 términos coincide");
    expect(glossaryCopy.es.matches(57, 57)).toBe("57 de 57 términos coinciden");
  });

  it("quotes the search in the no-results message", () => {
    expect(glossaryCopy.en.noResults("xyz")).toContain("“xyz”");
    expect(glossaryCopy.es.noResults("xyz")).toContain("«xyz»");
  });
});

import { describe, expect, it } from "vitest";
import { glossaryCopy } from "./glossary-copy";

describe("glossaryCopy", () => {
  it("counts all terms, or the matching ones", () => {
    expect(glossaryCopy.en.count(64, 64)).toBe("64 terms");
    expect(glossaryCopy.en.count(1, 64)).toBe("1 of 64 terms matches");
    expect(glossaryCopy.en.count(3, 64)).toBe("3 of 64 terms match");
    expect(glossaryCopy.es.count(64, 64)).toBe("64 términos");
    expect(glossaryCopy.es.count(1, 64)).toBe("1 de 64 términos coincide");
    expect(glossaryCopy.es.count(3, 64)).toBe("3 de 64 términos coinciden");
  });

  it("quotes the search in the no-results message", () => {
    expect(glossaryCopy.en.noResults("xyz")).toContain("“xyz”");
    expect(glossaryCopy.es.noResults("xyz")).toContain("«xyz»");
  });
});

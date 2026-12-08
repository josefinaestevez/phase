import { describe, expect, it } from "vitest";
import { geminiNote, profilesCopy } from "@/lib/profiles-copy";

const configured = true;

describe("My data copy", () => {
  it.each(["en", "es"] as const)("mentions Gemini only when it's configured (%s)", (language) => {
    expect(geminiNote(language, configured)).toBe(profilesCopy[language].gemini);
    expect(geminiNote(language, false)).toBeNull();
  });

  it("says what is sent to Gemini and that it's the free tier", () => {
    expect(geminiNote("en", configured)).toContain("transits and chart positions");
    expect(geminiNote("en", configured)).toContain("free tier");
    expect(geminiNote("en", configured)).toContain("human reviewers");
    expect(geminiNote("es", configured)).toContain("de la carta");
    expect(geminiNote("es", configured)).toContain("plan gratuito");
  });

  it("has the same entries in English and Spanish", () => {
    expect(Object.keys(profilesCopy.es).sort()).toEqual(Object.keys(profilesCopy.en).sort());
  });

  it.each(["en", "es"] as const)("names the person being edited (%s)", (language) => {
    const copy = profilesCopy[language];
    for (const text of [copy.editPerson("Alex"), copy.editTitle("Alex"), copy.editSaved("Alex")])
      expect(text).toContain("Alex");
  });

  it.each([
    ["en", /journal/i, /name/i],
    ["es", /diario/i, /nombre/i],
  ] as const)(
    "warns that editing details keeps old readings in the journal without the name (%s)",
    (language, journal, name) => {
      expect(profilesCopy[language].readingsUnlinked).toMatch(journal);
      expect(profilesCopy[language].readingsUnlinked).toMatch(name);
    }
  );

  it.each([
    ["en", /email/i, /birth details/i, /readings/i, /summary/i],
    ["es", /correo/i, /datos de nacimiento/i, /lecturas/i, /resumen/i],
  ] as const)(
    "lists everything kept, including summaries saved with readings (%s)",
    (language, email, birth, readings, summary) => {
      const stored = profilesCopy[language].stored;
      expect(stored.some((line) => email.test(line))).toBe(true);
      expect(stored.some((line) => birth.test(line))).toBe(true);
      const readingLines = stored.filter((line) => readings.test(line));
      expect(readingLines).toHaveLength(1);
      expect(readingLines[0]).toMatch(summary);
      expect(readingLines[0]).toContain("Google Gemini");
    }
  );
});

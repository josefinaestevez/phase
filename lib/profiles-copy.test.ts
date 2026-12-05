import { describe, expect, it } from "vitest";
import { geminiNote, profilesCopy, storedItems } from "@/lib/profiles-copy";

describe("My data copy", () => {
  it.each(["en", "es"] as const)("mentions Gemini only for the summaries that are shown (%s)", (language) => {
    const note = profilesCopy[language].gemini;
    expect(geminiNote(language, { day: false, chart: false })).toBeNull();
    expect(geminiNote(language, { day: true, chart: false })).toBe(note.day);
    expect(geminiNote(language, { day: false, chart: true })).toBe(note.chart);
    expect(geminiNote(language, { day: true, chart: true })).toBe(note.both);
  });

  it("says what each summary sends to Gemini", () => {
    expect(geminiNote("en", { day: true, chart: false })).toContain("transits");
    expect(geminiNote("en", { day: false, chart: true })).toContain("chart positions");
    expect(geminiNote("es", { day: true, chart: false })).toContain("tránsitos");
    expect(geminiNote("es", { day: false, chart: true })).toContain("posiciones calculadas de la carta");
  });

  it.each(["en", "es"] as const)("lists saved summaries only while the day summary is shown (%s)", (language) => {
    const copy = profilesCopy[language];
    expect(storedItems(language, false)).toEqual(copy.stored);
    expect(storedItems(language, true)).toEqual([...copy.stored.slice(0, -1), copy.storedReadingsWithSummary]);
  });
});

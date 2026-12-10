import { describe, expect, it } from "vitest";
import { acceptedLanguage } from "./language";

describe("acceptedLanguage", () => {
  it.each([
    ["es-AR,es;q=0.9,en;q=0.8", "es"],
    ["en-US,en;q=0.9,es;q=0.8", "en"],
    ["fr-FR,es;q=0.5,en;q=0.7", "en"],
    ["es;q=0", null],
    ["fr", null],
    ["", null],
    [null, null],
  ])("picks %j as %j", (header, expected) => {
    expect(acceptedLanguage(header)).toBe(expected);
  });
});

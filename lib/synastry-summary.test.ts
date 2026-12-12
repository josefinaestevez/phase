import { describe, expect, it } from "vitest";
import { computeSynastry } from "./synastry";
import { isAngleContact, synastryOverlay } from "./synastry-overlay";
import { buildSynastryPrompt, synastryCacheKey } from "./synastry-summary";
import type { BirthData, SynastryAspect } from "@/types";

const timed: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};
const untimed: BirthData = {
  birthDate: "1990-06-15",
  birthPlace: "Paris",
  lat: 48.8566,
  lon: 2.3522,
  timezone: "Europe/Paris",
};
const settings = { houseSystem: "placidus", nodeType: "true" } as const;

describe("buildSynastryPrompt", () => {
  const overlay = synastryOverlay(computeSynastry(timed, untimed), settings);

  it("gives both people's core placements, the aspects by theme and the houses", () => {
    const prompt = buildSynastryPrompt(overlay);
    expect(prompt).toMatch(/^The reader \(first person\): Sun in Cancer/);
    expect(prompt).toContain("The second person: Sun in Gemini");
    expect(prompt).toContain("Moon in"); // the second Moon, marked uncertain
    expect(prompt).toContain("(uncertain: birth time unknown)");
    expect(prompt).toMatch(
      /\n(attraction|communication|support|friction):\n- first person's \w+ \w+ second person's \w+ \(orb/
    );
    expect(prompt).toContain("First person's planets in the second person's houses: unknown");
    expect(prompt).toMatch(/Second person's planets in the first person's houses: Sun in house \d+/);
    expect(prompt).not.toContain("Buenos Aires");
  });

  it("gives the model the key contacts and the tightest aspects, and marks an untimed Moon's house as uncertain", () => {
    const lines = buildSynastryPrompt(overlay)
      .split("\n")
      .filter((line) => line.startsWith("- first person's"));
    const kept = new Set([...overlay.keyContacts.filter((c) => !isAngleContact(c)), ...overlay.aspects.slice(0, 12)]);
    expect(lines).toHaveLength(kept.size);
    const marked = lines.filter((line) => line.endsWith(" (key contact)"));
    const keyAspects = overlay.keyContacts.filter((contact): contact is SynastryAspect => !isAngleContact(contact));
    expect(marked).toHaveLength(keyAspects.length);
    for (const { planetA, planetB, aspect } of keyAspects) {
      expect(
        marked.some((line) => line.includes(`first person's ${planetA} ${aspect.type} second person's ${planetB} `))
      ).toBe(true);
    }
    const untimedFirst = synastryOverlay(computeSynastry(untimed, timed), settings);
    expect(buildSynastryPrompt(untimedFirst)).toMatch(/second person's houses: .*Moon in house \d+ \(uncertain\)/);
  });

  it("gives the planets on each other's angles, and says when a chart has none", () => {
    const prompt = buildSynastryPrompt(overlay);
    // The first person has a birth time, so the second person's planets can be on their angles.
    expect(prompt).toMatch(
      /Second person's planets on the first person's angles: (none|\w+ (conjunction|opposition) (Ascendant|Midheaven) \(orb)/
    );
    expect(prompt).toContain("First person's planets on the second person's angles: unknown");
    const both = synastryOverlay(computeSynastry(timed, { ...timed, birthDate: "1986-01-20" }), settings);
    expect(buildSynastryPrompt(both)).not.toContain("angles: unknown");
  });

  it("doesn't call the first person the reader when they aren't", () => {
    expect(buildSynastryPrompt(overlay, false)).toMatch(/^The first person: /);
  });
});

describe("synastryCacheKey", () => {
  const key = (a: BirthData, b: BirthData, houseSystem: "placidus" | "koch" = "placidus") =>
    synastryCacheKey(a, b, synastryOverlay(computeSynastry(a, b), { ...settings, houseSystem }));

  it("ignores place names but not the order of the two people", () => {
    expect(key(timed, untimed)).toBe(key({ ...timed, birthPlace: "BA" }, untimed));
    expect(key(timed, untimed)).not.toBe(key(untimed, timed));
  });

  it("holds no birth details and ignores the node type, which the prompt doesn't use", () => {
    const k = key(timed, untimed);
    expect(k).not.toContain("1985");
    expect(k).not.toContain("-34.6");
    expect(k).toBe(
      synastryCacheKey(
        timed,
        untimed,
        synastryOverlay(computeSynastry(timed, untimed), { ...settings, nodeType: "mean" })
      )
    );
  });

  it("keys on the house system actually used", () => {
    expect(key(timed, untimed)).not.toBe(key(timed, untimed, "koch"));
    // Without houses on either side the house system doesn't matter.
    expect(key(untimed, untimed)).toBe(key(untimed, untimed, "koch"));
  });
});

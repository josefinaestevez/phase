import { describe, expect, it } from "vitest";
import { createReadingSaveAttempt, readingDateSchema, readingSnapshot, readingSnapshotSchema } from "@/lib/journal";
import { getTransits } from "@/lib/transits/ephemeris-provider";
import { formatTransitDegree } from "@/lib/transits/format";

describe("saved transit readings", () => {
  const birth = { birthDate: "1990-06-15", birthPlace: "Buenos Aires", birthTime: "14:30" };
  const day = new Date("2026-12-04T21:15:00Z");

  it("round trips a dated calculation with its displayed summary and without raw birth data", async () => {
    const result = await getTransits(birth, day);
    const summary = {
      language: "en" as const,
      data: { headline: "", summary: "Make time to reflect.", themes: [], gentle_suggestion: "" },
    };
    const saved = JSON.parse(JSON.stringify(readingSnapshot(result, true, summary)));
    expect(readingSnapshotSchema.parse(saved)).toEqual({
      version: 1,
      transits: result.transits,
      natalPositions: result.natalPositions,
      birthTimeKnown: true,
      summary,
    });
    expect(saved).not.toHaveProperty("birthDate");
    expect(saved).not.toHaveProperty("birthPlace");
    expect(saved).not.toHaveProperty("birthTime");
    // Names live only in phase_profiles; readings never copy them.
    expect(readingSnapshotSchema.parse({ ...saved, subject: "Alex" })).not.toHaveProperty("subject");
    expect(readingDateSchema.parse("2026-12-04T21:15:00+00:00")).toBeTruthy();
  });

  it("excludes sample readings and rejects unsupported snapshots", async () => {
    const result = await getTransits(birth, day);
    expect(readingSnapshot({ ...result, provider: "mock" }, false)).toBeNull();
    expect(readingSnapshotSchema.safeParse({ ...readingSnapshot(result, false), version: 2 }).success).toBe(false);
  });

  it("displays 29° when a legacy snapshot rounded a natal position to 30°", () => {
    const reading = readingSnapshotSchema.parse({
      version: 1,
      transits: [],
      natalPositions: [{ planet: "Sun", longitude: 329.999, sign: "Aquarius", degreeInSign: 30 }],
      birthTimeKnown: false,
    });
    const [sun] = reading.natalPositions;
    expect(sun).toMatchObject({ sign: "Aquarius", degreeInSign: 30 });
    expect(formatTransitDegree(sun.degreeInSign, "en")).toBe("29°");
  });

  it("reuses a journal ID on retries until the save attempt is reset", () => {
    const attempt = createReadingSaveAttempt();
    const initialId = attempt.getId();
    expect(attempt.getId()).toBe(initialId);
    attempt.reset();
    expect(attempt.getId()).not.toBe(initialId);
  });
});

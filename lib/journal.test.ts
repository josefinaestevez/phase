import { describe, expect, it } from "vitest";
import { birthDetailsKey, createReadingSaveAttempt, readingDateSchema, readingSnapshot, readingSnapshotSchema } from "@/lib/journal";
import { getTransits } from "@/lib/transits/ephemeris-provider";

describe("saved transit readings", () => {
  const birth = { birthDate: "1990-06-15", birthPlace: "Buenos Aires", birthTime: "14:30" };
  const day = new Date("2026-12-04T21:15:00Z");

  it("round trips a dated calculation with its displayed summary and without raw birth data", async () => {
    const result = await getTransits(birth, day);
    const summary = {
      language: "en" as const,
      data: { headline: "", summary: "Make time to reflect.", themes: [], gentle_suggestion: "" },
    };
    const saved = JSON.parse(JSON.stringify(readingSnapshot(result, birth, summary)));
    expect(readingSnapshotSchema.parse(saved)).toEqual({
      version: 1,
      transits: result.transits,
      natalPositions: result.natalPositions,
      birthTimeKnown: true,
      detailsKey: birthDetailsKey(birth),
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
    expect(readingSnapshot({ ...result, provider: "mock" }, birth)).toBeNull();
    expect(readingSnapshotSchema.safeParse({ ...readingSnapshot(result, birth), version: 2 }).success).toBe(false);
    expect(readingSnapshotSchema.safeParse({ ...readingSnapshot(result, birth), detailsKey: "1990-06-15" }).success).toBe(false);
  });

  it("parses readings saved before the details fingerprint", async () => {
    const result = await getTransits(birth, day);
    const { detailsKey, ...older } = readingSnapshot(result, { ...birth, birthTime: undefined })!;
    expect(detailsKey).toBeDefined();
    expect(readingSnapshotSchema.parse(older)).toEqual({ ...older });
  });

  it("fingerprints what the calculation depends on, without the place name", () => {
    const details = { birthDate: "1990-06-15", birthTime: "14:30", lat: -34.6, lon: -58.38 };
    const key = birthDetailsKey(details);
    expect(key).toMatch(/^[0-9a-f]{14}$/);
    expect(birthDetailsKey({ ...details })).toBe(key);
    expect(birthDetailsKey({ ...details, birthPlace: "Elsewhere" } as typeof details)).toBe(key);
    for (const changed of [
      { birthDate: "1990-06-16" }, { birthTime: "06:45" }, { birthTime: undefined }, { lat: -34.61 }, { lon: -58.39 },
    ]) expect(birthDetailsKey({ ...details, ...changed })).not.toBe(key);
    // No time and an empty time are the same details.
    expect(birthDetailsKey({ ...details, birthTime: "" })).toBe(birthDetailsKey({ ...details, birthTime: undefined }));
  });

  it("reuses a journal ID on retries until the save attempt is reset", () => {
    const attempt = createReadingSaveAttempt();
    const initialId = attempt.getId();
    expect(attempt.getId()).toBe(initialId);
    attempt.reset();
    expect(attempt.getId()).not.toBe(initialId);
  });
});

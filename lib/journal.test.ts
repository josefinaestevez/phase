import { describe, expect, it } from "vitest";
import {
  afterReadingDeleted,
  birthDetailsKey,
  createReadingSaveAttempt,
  journalPage,
  readingDateSchema,
  readingSnapshot,
  readingSnapshotSchema,
} from "@/lib/journal";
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

  it("saves the explanations opened for its sections, per language, and drops a malformed set", async () => {
    const result = await getTransits(birth, day);
    const [transit] = result.transits;
    const explanations = {
      [`transit:${transit.id}`]: { en: "For you, today.", es: "Para ti, hoy." },
      natalPositions: { es: "Tus posiciones." },
      "placidus-true|self|wheel": { en: "A chart section, not saved here." },
    };
    const saved = JSON.parse(JSON.stringify(readingSnapshot(result, birth, undefined, explanations)));
    expect(readingSnapshotSchema.parse(saved).explanations).toEqual({
      [`transit:${transit.id}`]: { en: "For you, today.", es: "Para ti, hoy." },
      natalPositions: { es: "Tus posiciones." },
    });
    expect(readingSnapshot(result, birth, undefined, {})).not.toHaveProperty("explanations");
    // A reading stays readable even if its explanations aren't.
    const parsed = readingSnapshotSchema.parse({ ...saved, explanations: { natalPositions: "text" } });
    expect(parsed.explanations).toBeUndefined();
    expect(parsed.transits).toEqual(result.transits);
  });

  it("excludes sample readings and rejects unsupported snapshots", async () => {
    const result = await getTransits(birth, day);
    expect(readingSnapshot({ ...result, provider: "mock" }, birth)).toBeNull();
    expect(readingSnapshotSchema.safeParse({ ...readingSnapshot(result, birth), version: 2 }).success).toBe(false);
    expect(
      readingSnapshotSchema.safeParse({ ...readingSnapshot(result, birth), detailsKey: "1990-06-15" }).success
    ).toBe(false);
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
      { birthDate: "1990-06-16" },
      { birthTime: "06:45" },
      { birthTime: undefined },
      { lat: -34.61 },
      { lon: -58.39 },
    ])
      expect(birthDetailsKey({ ...details, ...changed })).not.toBe(key);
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

describe("deleting a reading from the journal list", () => {
  const rows = (...ids: string[]) => ids.map((id) => ({ id }));
  const loaded = (...ids: string[]) => journalPage(rows(...ids), 2);

  it("knows there's a later page from the look-ahead row", () => {
    expect(loaded("a", "b")).toEqual({ rows: rows("a", "b"), hasMore: false });
    expect(loaded("a", "b", "c")).toEqual({ rows: rows("a", "b", "c"), hasMore: true });
  });

  it("moves the next page's first row up and keeps offering the next page", () => {
    expect(afterReadingDeleted(loaded("a", "b", "c"), "b", 1, 2)).toEqual({
      list: { rows: rows("a", "c"), hasMore: true },
      page: 1,
      focusId: "c",
    });
  });

  it("keeps offering the next page after several deletes, until a load says otherwise", () => {
    const first = afterReadingDeleted(loaded("a", "b", "c"), "a", 0, 2);
    expect(afterReadingDeleted(first.list, "b", 0, 2)).toEqual({
      list: { rows: rows("c"), hasMore: true },
      page: 0,
      focusId: "c",
    });
  });

  it("focuses the row before when the last shown row goes", () => {
    expect(afterReadingDeleted(loaded("a", "b"), "b", 0, 2)).toEqual({
      list: { rows: rows("a"), hasMore: false },
      page: 0,
      focusId: "a",
    });
  });

  it("goes back a page when the page empties, or stays on the first one", () => {
    expect(afterReadingDeleted(loaded("a"), "a", 2, 2)).toMatchObject({ page: 1, focusId: null });
    expect(afterReadingDeleted(loaded("a"), "a", 0, 2)).toEqual({
      list: { rows: [], hasMore: false },
      page: 0,
      focusId: null,
    });
  });

  it("leaves the page alone and focuses the heading for a row it doesn't hold", () => {
    expect(afterReadingDeleted(loaded("a"), "z", 0, 2)).toEqual({
      list: { rows: rows("a"), hasMore: false },
      page: 0,
      focusId: null,
    });
  });
});

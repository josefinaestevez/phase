import { describe, expect, it } from "vitest";
import { afterReadingDeleted, createReadingSaveAttempt, journalPage, readingDateSchema, readingSnapshot, readingSnapshotSchema } from "@/lib/journal";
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
      list: { rows: rows("a", "c"), hasMore: true }, page: 1, focusId: "c",
    });
  });

  it("keeps offering the next page after several deletes, until a load says otherwise", () => {
    const first = afterReadingDeleted(loaded("a", "b", "c"), "a", 0, 2);
    expect(afterReadingDeleted(first.list, "b", 0, 2)).toEqual({
      list: { rows: rows("c"), hasMore: true }, page: 0, focusId: "c",
    });
  });

  it("focuses the row before when the last shown row goes", () => {
    expect(afterReadingDeleted(loaded("a", "b"), "b", 0, 2)).toEqual({
      list: { rows: rows("a"), hasMore: false }, page: 0, focusId: "a",
    });
  });

  it("goes back a page when the page empties, or stays on the first one", () => {
    expect(afterReadingDeleted(loaded("a"), "a", 2, 2)).toMatchObject({ page: 1, focusId: null });
    expect(afterReadingDeleted(loaded("a"), "a", 0, 2)).toEqual({
      list: { rows: [], hasMore: false }, page: 0, focusId: null,
    });
  });

  it("leaves the page alone and focuses the heading for a row it doesn't hold", () => {
    expect(afterReadingDeleted(loaded("a"), "z", 0, 2)).toEqual({
      list: { rows: rows("a"), hasMore: false }, page: 0, focusId: null,
    });
  });
});

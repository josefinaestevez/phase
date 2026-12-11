import { describe, expect, it } from "vitest";
import {
  afterReadingDeleted,
  birthDetailsKey,
  createReadingSaveAttempt,
  journalPage,
  readingDateSchema,
  readingSnapshot,
  readingSnapshotSchema,
  summaryFor,
  solarReturnId,
  solarReturnSnapshot,
  solarReturnSnapshotSchema,
  synastryId,
  synastrySnapshot,
  synastrySnapshotSchema,
} from "@/lib/journal";
import { computeSynastry } from "@/lib/synastry";
import { computeSolarReturn } from "@/lib/solar-return";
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

  it("rejects unsupported snapshots", async () => {
    const result = await getTransits(birth, day);
    expect(readingSnapshotSchema.safeParse({ ...readingSnapshot(result, birth), version: 2 }).success).toBe(false);
    expect(
      readingSnapshotSchema.safeParse({ ...readingSnapshot(result, birth), detailsKey: "1990-06-15" }).success
    ).toBe(false);
  });

  it("parses readings saved before the details fingerprint", async () => {
    const result = await getTransits(birth, day);
    const { detailsKey, ...older } = readingSnapshot(result, { ...birth, birthTime: undefined });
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

describe("saved solar returns", () => {
  const birth = {
    birthDate: "1990-06-15",
    birthPlace: "Buenos Aires",
    birthTime: "14:30",
    timezone: "America/Argentina/Buenos_Aires",
  };
  const place = { lat: -34.6, lon: -58.4 };

  it("round trips through JSON, without raw birth details and within the row's size limit", () => {
    const solarReturn = computeSolarReturn(birth, 2026, place);
    const saved = JSON.parse(JSON.stringify(solarReturnSnapshot(solarReturn, birth, null)));
    expect(solarReturnSnapshotSchema.parse(saved)).toEqual({
      version: 1,
      kind: "solar-return",
      year: 2026,
      moment: solarReturn.moment,
      timezone: "America/Argentina/Buenos_Aires",
      approximate: false,
      placeName: null,
      detailsKey: birthDetailsKey(birth),
      chart: solarReturn.chart,
    });
    for (const key of ["birthDate", "birthPlace", "birthTime", "lat", "lon"]) expect(saved).not.toHaveProperty(key);
    // phase_saved_readings allows 128 KiB a row.
    expect(JSON.stringify(saved).length).toBeLessThan(131072 / 2);
  });

  it("keeps the name of a place the reader chose, and a return with no houses", () => {
    const solarReturn = computeSolarReturn({ ...birth, birthTime: undefined }, 2026, null);
    const saved = JSON.parse(JSON.stringify(solarReturnSnapshot(solarReturn, birth, "Madrid, España")));
    const parsed = solarReturnSnapshotSchema.parse(saved);
    expect(parsed.placeName).toBe("Madrid, España");
    expect(parsed.chart.houses).toBeUndefined();
  });

  it("keeps the summary the reader asked for, and drops nothing else", () => {
    const summary = {
      language: "es" as const,
      data: { headline: "Un año firme", summary: "Una. Dos.", themes: ["calma"], gentle_suggestion: "Respira." },
    };
    const solarReturn = computeSolarReturn(birth, 2026, place);
    const withSummary = solarReturnSnapshot(solarReturn, birth, null, summary);
    const saved = JSON.parse(JSON.stringify(withSummary));
    expect(solarReturnSnapshotSchema.parse(saved).summary).toEqual(summary);
    expect(solarReturnSnapshotSchema.parse(saved).chart).toEqual(solarReturn.chart);
    // Without one, the snapshot has no summary key at all (and older saved returns still parse).
    expect(solarReturnSnapshot(solarReturn, birth, null)).not.toHaveProperty("summary");
    expect(solarReturnSnapshotSchema.safeParse({ ...saved, summary: { language: "fr", data: {} } }).success).toBe(
      false
    );
    expect(JSON.stringify(saved).length).toBeLessThan(131072 / 2);
  });

  it("offers the saved summary only for the language, settings and wording it was written for", () => {
    const data = { headline: "A steady year", summary: "One. Two.", themes: ["calm"], gentle_suggestion: "Breathe." };
    const solarReturn = computeSolarReturn(birth, 2026, place);
    const shown = { language: "en", houseSystem: "koch", nodeType: "mean", forSelf: true } as const;
    const saved = solarReturnSnapshot(solarReturn, birth, null, { ...shown, data });
    expect(solarReturnSnapshotSchema.parse(saved).summary).toEqual({ ...shown, data });
    expect(summaryFor(saved.summary, shown)).toEqual(data);
    expect(summaryFor(saved.summary, { ...shown, language: "es" })).toBeUndefined();
    expect(summaryFor(saved.summary, { ...shown, houseSystem: "placidus" })).toBeUndefined();
    expect(summaryFor(saved.summary, { ...shown, nodeType: "true" })).toBeUndefined();
    expect(summaryFor(saved.summary, { ...shown, forSelf: false })).toBeUndefined();
    expect(summaryFor(undefined, shown)).toBeUndefined();
    // Saved before the settings were recorded: the default ones, either wording.
    const older = solarReturnSnapshot(solarReturn, birth, null, { language: "en", data });
    const defaults = { language: "en", houseSystem: "placidus", nodeType: "true", forSelf: false } as const;
    expect(summaryFor(older.summary, defaults)).toEqual(data);
    expect(summaryFor(older.summary, { ...defaults, houseSystem: "koch" })).toBeUndefined();
  });

  it("is told apart from a transit reading by its kind", async () => {
    const saved = JSON.parse(JSON.stringify(solarReturnSnapshot(computeSolarReturn(birth, 2026, place), birth, null)));
    expect(readingSnapshotSchema.safeParse(saved).success).toBe(false);
    expect(solarReturnSnapshotSchema.safeParse({ ...saved, kind: undefined }).success).toBe(false);
    expect(solarReturnSnapshotSchema.safeParse({ ...saved, chart: { ...saved.chart, planets: "x" } }).success).toBe(
      false
    );
  });

  it("has one journal row for the same account, details, year and place", () => {
    const snapshot = (year: number, placeName: string | null) =>
      solarReturnSnapshot(computeSolarReturn(birth, year, place), birth, placeName);
    const id = solarReturnId("user-1", snapshot(2026, null));
    expect(solarReturnId("user-1", snapshot(2026, null))).toBe(id);
    expect(solarReturnId("user-1", snapshot(2027, null))).not.toBe(id);
    expect(solarReturnId("user-1", snapshot(2026, "Madrid"))).not.toBe(id);
    expect(solarReturnId("user-2", snapshot(2026, null))).not.toBe(id);
    expect(
      solarReturnId(
        "user-1",
        solarReturnSnapshot(computeSolarReturn(birth, 2026, place), { ...birth, birthDate: "1991-06-15" }, null)
      )
    ).not.toBe(id);
    // A save attempt for it keeps that ID, even after a reset.
    const attempt = createReadingSaveAttempt(id);
    expect(attempt.getId()).toBe(id);
    attempt.reset();
    expect(attempt.getId()).toBe(id);
  });
});

describe("saved synastries", () => {
  const ana = {
    birthDate: "1985-07-09",
    birthPlace: "Buenos Aires",
    birthTime: "15:20",
    lat: -34.6037,
    lon: -58.3816,
    timezone: "America/Argentina/Buenos_Aires",
  };
  const leo = { birthDate: "1990-06-15", birthPlace: "Paris", lat: 48.8566, lon: 2.3522, timezone: "Europe/Paris" };
  const people: Parameters<typeof synastrySnapshot>[1] = [
    { name: "Ana", birthData: ana },
    { name: "Leo", birthData: leo },
  ];
  const reading = computeSynastry(ana, leo);

  it("round trips through JSON with the names and charts, without the places, within the row's size limit", () => {
    const summary = {
      language: "es" as const,
      data: { headline: "Ritmos distintos", summary: "Una. Dos.", themes: ["calma"], gentle_suggestion: "Hablad." },
      houseSystem: "koch" as const,
      forSelf: false,
    };
    const saved = JSON.parse(JSON.stringify(synastrySnapshot(reading, people, summary)));
    expect(synastrySnapshotSchema.parse(saved)).toEqual({
      version: 1,
      kind: "synastry",
      names: ["Ana", "Leo"],
      detailsKeys: [birthDetailsKey(ana), birthDetailsKey(leo)],
      a: reading.a,
      b: reading.b,
      aspects: reading.aspects,
      summary,
    });
    const text = JSON.stringify(saved);
    // The charts carry each birth moment (the save help says so), but no places or coordinates.
    for (const value of ["Buenos Aires", "Paris", "-34.6037", "48.8566"]) expect(text).not.toContain(value);
    // phase_saved_readings allows 128 KiB a row.
    expect(text.length).toBeLessThan(131072 / 2);
  });

  it("is never read as another kind of reading, nor another as a synastry", () => {
    const saved = JSON.parse(JSON.stringify(synastrySnapshot(reading, people)));
    expect(solarReturnSnapshotSchema.safeParse(saved).success).toBe(false);
    expect(readingSnapshotSchema.safeParse(saved).success).toBe(false);
    expect(synastrySnapshotSchema.safeParse({ ...saved, kind: "solar-return" }).success).toBe(false);
    expect(synastrySnapshotSchema.safeParse({ ...saved, names: ["Ana"] }).success).toBe(false);
  });

  it("keeps one journal row per account, people, order and names", () => {
    const snapshot = synastrySnapshot(reading, people);
    const id = synastryId("owner-1", snapshot);
    expect(synastryId("owner-1", synastrySnapshot(reading, people, undefined))).toBe(id);
    expect(synastryId("owner-2", snapshot)).not.toBe(id);
    expect(synastryId("owner-1", synastrySnapshot(computeSynastry(leo, ana), [people[1], people[0]]))).not.toBe(id);
    expect(synastryId("owner-1", { ...snapshot, names: ["Ana", "L."] })).not.toBe(id);
  });
});

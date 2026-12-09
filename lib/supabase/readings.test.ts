import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteReading, findLatestReading, getReading, listReadings, updateReading, upsertReading } from "./readings";
import { fakeClient } from "./test-client";
import type { ReadingSnapshot } from "@/lib/journal";

const create = vi.hoisted(() => vi.fn());
vi.mock("./browser", () => ({ createAuthBrowserClient: create }));

const answerWith = (...answers: Parameters<typeof fakeClient>) => {
  const fake = fakeClient(...answers);
  create.mockReturnValue(fake.client);
  return fake;
};
const signal = new AbortController().signal;
const reading = {} as ReadingSnapshot;
const row = { id: "r", user_id: "u", calculated_for: "2026-12-08T00:00:00Z", reading, profile_id: "p" };

beforeEach(() => create.mockReset());

describe("upsertReading", () => {
  it("saves", async () => {
    answerWith({});
    expect(await upsertReading(row)).toBe("saved");
  });

  it("saves unlinked when the person was deleted meanwhile", async () => {
    const { calls } = answerWith({ error: { code: "23503" } }, {});
    expect(await upsertReading(row)).toBe("saved");
    expect(calls.filter(([method]) => method === "upsert")[1][1]).toMatchObject({ profile_id: null });
  });

  it("tells a full journal from other failures", async () => {
    answerWith({ error: { code: "PH001" } });
    expect(await upsertReading(row)).toBe("full");
    answerWith({ error: { code: "500" } });
    expect(await upsertReading(row)).toBe("failed");
    answerWith(new Error("offline"));
    expect(await upsertReading(row)).toBe("failed");
  });
});

describe("updateReading", () => {
  const patch = { reading, profile_id: "p" };

  it("tells a saved row from one that no longer exists", async () => {
    answerWith({ data: [{ id: "r" }] });
    expect(await updateReading("u", "r", patch)).toBe("saved");
    answerWith({ data: [] });
    expect(await updateReading("u", "r", patch)).toBe("gone");
  });

  it("retries unlinked, and reports failures", async () => {
    answerWith({ error: { code: "23503" } }, { data: [{ id: "r" }] });
    expect(await updateReading("u", "r", patch)).toBe("saved");
    answerWith({ error: {} });
    expect(await updateReading("u", "r", patch)).toBe("failed");
    answerWith(new Error("offline"));
    expect(await updateReading("u", "r", patch)).toBe("failed");
  });
});

describe("reading the journal", () => {
  it("lists rows with their person, however PostgREST shapes it", async () => {
    const person = { name: "Ana", is_self: false };
    answerWith({
      data: [
        { id: "1", profile: person },
        { id: "2", profile: [person] },
        { id: "3", profile: { name: 1 } },
      ],
    });
    const rows = await listReadings("u", 0, 20, signal);
    expect(rows?.map((entry) => entry.profile)).toEqual([person, person, null]);
  });

  it("tells a solar return, with its year, from a day of transits", async () => {
    answerWith({
      data: [
        { id: "1", profile: null },
        { id: "2", profile: null, kind: "solar-return", year: "2026", tz: "Europe/Madrid" },
        { id: "3", profile: null, kind: "solar-return", year: "soon" },
        { id: "4", profile: null, kind: "other" },
      ],
    });
    const rows = await listReadings("u", 0, 20, signal);
    expect(rows?.map(({ id, kind }) => [id, kind])).toEqual([
      ["1", "transits"],
      ["2", "solar-return"],
      ["3", "transits"],
      ["4", "transits"],
    ]);
    expect(rows?.[1]).toMatchObject({ year: 2026, timezone: "Europe/Madrid" });
  });

  it("looks for today's transits among transit readings only", async () => {
    const { calls } = answerWith({ data: { id: "r" } });
    await findLatestReading("u", "p", signal);
    expect(calls).toContainEqual(["is", "reading->>kind", null]);
  });

  it("returns null on failure", async () => {
    answerWith({ error: {} });
    expect(await listReadings("u", 0, 20, signal)).toBeNull();
    answerWith(new Error("offline"));
    expect(await listReadings("u", 0, 20, signal)).toBeNull();
    answerWith({ error: {} });
    expect(await getReading("u", "r", signal)).toBeNull();
    answerWith(new Error("offline"));
    expect(await getReading("u", "r", signal)).toBeNull();
    answerWith(new Error("offline"));
    expect(await findLatestReading("u", "p", signal)).toBeNull();
  });

  it("returns one reading", async () => {
    answerWith({ data: { calculated_for: "date", reading: {}, profile: null } });
    expect(await getReading("u", "r", signal)).toEqual({ calculatedFor: "date", reading: {}, person: null });
    answerWith({ data: { id: "r" } });
    expect(await findLatestReading("u", "p", signal)).toEqual({ id: "r" });
  });
});

describe("deleteReading", () => {
  it("says whether it was deleted", async () => {
    answerWith({});
    expect(await deleteReading("u", "r")).toBe(true);
    answerWith({ error: {} });
    expect(await deleteReading("u", "r")).toBe(false);
    answerWith(new Error("offline"));
    expect(await deleteReading("u", "r")).toBe(false);
  });
});

it("does nothing without Supabase configured", async () => {
  create.mockReturnValue(null);
  expect(await upsertReading(row)).toBe("failed");
  expect(await updateReading("u", "r", { reading, profile_id: null })).toBe("failed");
  expect(await listReadings("u", 0, 1, signal)).toBeNull();
  expect(await getReading("u", "r", signal)).toBeNull();
  expect(await findLatestReading("u", "p", signal)).toBeNull();
  expect(await deleteReading("u", "r")).toBe(false);
});

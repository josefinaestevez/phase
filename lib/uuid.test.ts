import { afterEach, describe, expect, it, vi } from "vitest";
import { randomUuid, uuidFromText } from "@/lib/uuid";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("randomUuid", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("makes v4 UUIDs without crypto.randomUUID, as on plain http", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const ids = new Set(Array.from({ length: 50 }, () => randomUuid()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(V4);
  });
});

describe("uuidFromText", () => {
  it("is a v4 UUID that is the same for the same text, and differs for other text", () => {
    const id = uuidFromText("solar-return|user|details|2026|");
    expect(id).toMatch(V4);
    expect(uuidFromText("solar-return|user|details|2026|")).toBe(id);
    const others = new Set(
      Array.from({ length: 200 }, (_, year) => uuidFromText(`solar-return|user|details|${year}|`))
    );
    expect(others.size).toBe(200);
    expect(others).not.toContain(id);
    expect(uuidFromText("")).toMatch(V4);
  });
});

/**
 * Every route under app/api answers errors in the same JSON shape: a non-2xx status and `{ error }`,
 * plus `field` when the birth details are rejected (with `birthDateError` for out-of-range dates and
 * `birthPlaceError` for a place with no timezone); see validationErrorBody in lib/validation.ts. The
 * synastry routes take two people's details and also name whose were rejected (`person`).
 * A new route fails the inventory test until its errors are covered here.
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TransitInputField } from "@/types";

const gemini = vi.hoisted(() => ({ isGeminiConfigured: vi.fn(), generateJson: vi.fn() }));
vi.mock("@/lib/gemini", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/gemini")>()),
  ...gemini,
}));

const failures = vi.hoisted(() => ({ transits: false, chart: false }));
vi.mock("@/lib/transits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/transits")>();
  return {
    fetchTransits: (...args: Parameters<typeof actual.fetchTransits>) => {
      if (failures.transits) throw new Error("transit failure");
      return actual.fetchTransits(...args);
    },
  };
});
vi.mock("@/lib/natal/chart", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/natal/chart")>();
  return {
    ...actual,
    computeNatalChart: (...args: Parameters<typeof actual.computeNatalChart>) => {
      if (failures.chart) throw new Error("chart failure");
      return actual.computeNatalChart(...args);
    },
  };
});

const API_ROUTES = [
  "birth-details",
  "chart",
  "chart/summary",
  "explain",
  "feedback",
  "geocode",
  "solar-return",
  "solar-return/summary",
  "summary",
  "synastry",
  "synastry/summary",
  "transits",
] as const;
type ApiRoute = (typeof API_ROUTES)[number];

const ERROR_KEYS = new Set(["error", "field", "birthDateError", "birthPlaceError", "person"]);
const FIELDS: TransitInputField[] = ["birthDate", "birthTime", "birthPlace"];

/** Asserts the agreed error format and returns the parsed body. */
async function expectApiError(res: Response, status: number, field?: TransitInputField) {
  expect(res.status).toBe(status);
  expect(res.headers.get("Content-Type")).toContain("application/json");
  const body = await res.json();
  expect(Object.keys(body).filter((key) => !ERROR_KEYS.has(key))).toEqual([]);
  expect(body.error).toEqual(expect.stringMatching(/\S/));
  if (field) expect(body.field).toBe(field);
  if (body.field !== undefined) expect(FIELDS).toContain(body.field);
  if (body.person !== undefined) expect(["a", "b"]).toContain(body.person);
  if (body.birthDateError !== undefined) {
    expect(body.field).toBe("birthDate");
    expect(["future", "tooEarly"]).toContain(body.birthDateError);
  }
  return body;
}

const valid = {
  birthDate: "1990-06-15",
  birthPlace: "Buenos Aires, Argentina",
  birthTime: "14:30",
  lat: -34.6,
  lon: -58.4,
};

/** Bodies every birth-details route must reject, with the field to highlight. */
const INVALID_BIRTH_DETAILS: [string, unknown, TransitInputField | undefined][] = [
  ["malformed JSON", "{", undefined],
  ["a non-object body", 42, undefined],
  ["a missing birth date", { birthPlace: "Paris" }, "birthDate"],
  ["a missing birth place", { birthDate: "1990-06-15" }, "birthPlace"],
  ["an impossible date", { ...valid, birthDate: "1990-02-30" }, "birthDate"],
  ["a future date", { ...valid, birthDate: "2999-01-01" }, "birthDate"],
  ["a date before 1800", { ...valid, birthDate: "1799-12-31" }, "birthDate"],
  ["a bad time", { ...valid, birthTime: "25:00" }, "birthTime"],
  ["a latitude without longitude", { ...valid, lon: undefined }, "birthPlace"],
  ["an out-of-range latitude", { ...valid, lat: 95 }, "birthPlace"],
  ["an out-of-range longitude", { ...valid, lon: 181 }, "birthPlace"],
];

type PostRoute = Exclude<ApiRoute, "geocode">;
const routeModules: Record<PostRoute, () => Promise<{ POST: (req: NextRequest) => Promise<Response> }>> = {
  "birth-details": () => import("./birth-details/route"),
  chart: () => import("./chart/route"),
  "solar-return": () => import("./solar-return/route"),
  "solar-return/summary": () => import("./solar-return/summary/route"),
  "chart/summary": () => import("./chart/summary/route"),
  explain: () => import("./explain/route"),
  feedback: () => import("./feedback/route"),
  summary: () => import("./summary/route"),
  synastry: () => import("./synastry/route"),
  "synastry/summary": () => import("./synastry/summary/route"),
  transits: () => import("./transits/route"),
};

let ip = 0;
async function post(route: PostRoute, body: unknown, headers: Record<string, string> = {}) {
  const { POST } = await routeModules[route]();
  return POST(
    new NextRequest(`http://localhost/api/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": `10.9.0.${++ip}`, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

beforeEach(() => {
  failures.transits = false;
  failures.chart = false;
  // Drop any queued mockRejectedValueOnce a failed test left behind.
  gemini.isGeminiConfigured.mockReset();
  gemini.generateJson.mockReset();
  gemini.isGeminiConfigured.mockReturnValue(true);
  gemini.generateJson.mockResolvedValue({
    headline: "A steady day",
    summary: "One. Two. Three.",
    themes: ["focus"],
    gentle_suggestion: "Rest.",
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("covers every route under app/api", () => {
  const dir = fileURLToPath(new URL(".", import.meta.url));
  const routes = readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => /(^|\/)route\.(ts|tsx|js|mjs)$/.test(file))
    .map((file) => file.replace(/\/?route\.(ts|tsx|js|mjs)$/, ""))
    .sort();
  expect(routes).toEqual([...API_ROUTES].sort());
});

describe.each([
  "birth-details",
  "chart",
  "solar-return",
  "transits",
  "summary",
  "chart/summary",
  "solar-return/summary",
  "explain",
] as const)("POST /api/%s validation errors", (route) => {
  it.each(INVALID_BIRTH_DETAILS)("rejects %s with 400", async (_case, body, field) => {
    const res = await post(route, body);
    const json = await expectApiError(res, 400, field);
    if (!field) expect(json.field).toBeUndefined();
  });

  it("localizes the date-range message and names the range error", async () => {
    const json = await expectApiError(
      await post(route, { ...valid, birthDate: "2999-01-01", language: "es" }),
      400,
      "birthDate"
    );
    expect(json.birthDateError).toBe("future");
    expect(json.error).toMatch(/fecha de nacimiento/);
  });
});

describe.each(["synastry", "synastry/summary"] as const)("POST /api/%s validation errors", (route) => {
  it.each(INVALID_BIRTH_DETAILS)("rejects %s for either person with 400", async (_case, details, field) => {
    if (typeof details !== "object") {
      const json = await expectApiError(await post(route, details), 400);
      expect(json.field).toBeUndefined();
      return;
    }
    for (const person of ["a", "b"] as const) {
      const body = { a: valid, b: valid, [person]: details };
      const json = await expectApiError(await post(route, body), 400, field);
      expect(json.person).toBe(person);
    }
  });

  it("localizes the date-range message and names the range error", async () => {
    const body = { a: valid, b: { ...valid, birthDate: "2999-01-01" }, language: "es" };
    const json = await expectApiError(await post(route, body), 400, "birthDate");
    expect(json).toMatchObject({ birthDateError: "future", person: "b" });
    expect(json.error).toMatch(/fecha de nacimiento/);
  });
});

describe("POST /api/synastry", () => {
  it("answers a calculation failure with 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failures.chart = true;
    await expectApiError(await post("synastry", { a: valid, b: valid }), 500);
  });
});

describe("POST /api/synastry/summary", () => {
  const body = (lat: number) => ({ a: { ...valid, lat }, b: valid });

  it("answers 503 without a Gemini key", async () => {
    gemini.isGeminiConfigured.mockReturnValue(false);
    await expectApiError(await post("synastry/summary", body(-34.6)), 503);
  });

  it("rejects an unsupported language or settings with 400 and no field", async () => {
    for (const extra of [{ language: "fr" }, { houseSystem: "campanus" }]) {
      const json = await expectApiError(await post("synastry/summary", { ...body(-34.6), ...extra }), 400);
      expect(json.field).toBeUndefined();
    }
  });

  it("answers a generation failure with 500, a quota error with 503 and a timeout with 504", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    gemini.generateJson.mockRejectedValueOnce(new Error("upstream detail"));
    await expectApiError(await post("synastry/summary", body(-34.61)), 500);
    gemini.generateJson.mockRejectedValueOnce(Object.assign(new Error("Too Many Requests"), { status: 429 }));
    await expectApiError(await post("synastry/summary", body(-34.62)), 503);
    gemini.generateJson.mockRejectedValueOnce(new DOMException("aborted", "AbortError"));
    await expectApiError(await post("synastry/summary", body(-34.63)), 504);
  });

  it("answers 429 with Retry-After once a client is over its limit", async () => {
    const headers = { "x-real-ip": "192.0.2.54" };
    let res: Response | undefined;
    for (let i = 0; i < 11; i++) res = await post("synastry/summary", body(10 + i / 100), headers);
    await expectApiError(res!, 429);
    expect(res!.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("POST /api/transits", () => {
  it("answers a calculation failure with 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failures.transits = true;
    await expectApiError(await post("transits", valid), 500);
  });
});

describe("POST /api/chart", () => {
  it("answers a calculation failure with 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failures.chart = true;
    await expectApiError(await post("chart", valid), 500);
  });
});

describe.each([
  ["chart/summary", valid],
  ["explain", { ...valid, section: { kind: "wheel" } }],
  ["explain", { ...valid, section: { kind: "natalPositions" } }],
] as const)("POST /api/%s calculation", (route, body) => {
  it("answers a calculation failure with 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failures.chart = true;
    failures.transits = true;
    await expectApiError(await post(route, body), 500);
  });
});

describe.each(["summary", "chart/summary", "solar-return/summary", "explain"] as const)("POST /api/%s", (route) => {
  // The explain route also needs the section to explain.
  const base = route === "explain" ? { ...valid, section: { kind: "wheel" } } : valid;

  it("answers 503 without a Gemini key", async () => {
    gemini.isGeminiConfigured.mockReturnValue(false);
    await expectApiError(await post(route, base), 503);
  });

  it("rejects an unsupported language with 400 and no field", async () => {
    const json = await expectApiError(await post(route, { ...base, language: "fr" }), 400);
    expect(json.field).toBeUndefined();
  });

  it("answers a generation failure with 500, a quota error with 503 and a timeout with 504", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    gemini.generateJson.mockRejectedValueOnce(new Error("upstream detail"));
    await expectApiError(await post(route, { ...base, lat: -34.61 }), 500);
    gemini.generateJson.mockRejectedValueOnce(Object.assign(new Error("Too Many Requests"), { status: 429 }));
    await expectApiError(await post(route, { ...base, lat: -34.62 }), 503);
    gemini.generateJson.mockRejectedValueOnce(new DOMException("aborted", "AbortError"));
    await expectApiError(await post(route, { ...base, lat: -34.63 }), 504);
  });

  it("answers 429 with Retry-After once a client is over its limit", async () => {
    const headers = {
      "x-real-ip": `192.0.2.${{ summary: 50, "chart/summary": 51, explain: 52, "solar-return/summary": 53 }[route]}`,
    };
    let res: Response | undefined;
    for (let i = 0; i < 11; i++) res = await post(route, { ...base, lat: 10 + i / 100 }, headers);
    await expectApiError(res!, 429);
    expect(res!.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("POST /api/explain sections", () => {
  it("rejects a missing or unknown section with 400 and no field", async () => {
    for (const section of [undefined, { kind: "moon-phase" }, { kind: "planet", planet: "Vulcan" }]) {
      const json = await expectApiError(await post("explain", { ...valid, section }), 400);
      expect(json.field).toBeUndefined();
    }
  });

  it("answers a section the reading doesn't have with 404", async () => {
    await expectApiError(await post("explain", { ...valid, section: { kind: "transit", id: "Earth-trine-Sun" } }), 404);
  });
});

describe("POST /api/chart/summary settings", () => {
  it("rejects chart settings that are not allowed with 400 and no field", async () => {
    const json = await expectApiError(await post("chart/summary", { ...valid, houseSystem: "campanus" }), 400);
    expect(json.field).toBeUndefined();
  });
});

describe("POST /api/feedback", () => {
  const body = { type: "bug", message: "Something is off" };

  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["malformed JSON", "{"],
    ["an unknown type", { ...body, type: "praise" }],
    ["a too-short message", { ...body, message: "hi" }],
  ])("rejects %s with 400 and no field", async (_case, invalid) => {
    const json = await expectApiError(await post("feedback", invalid), 400);
    expect(json.field).toBeUndefined();
  });

  it("answers 503 when sending is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "");
    await expectApiError(await post("feedback", body), 503);
  });

  it("answers 429 with Retry-After once a client is over its limit", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const headers = { "x-real-ip": "192.0.2.60" };
    let res: Response | undefined;
    for (let i = 0; i < 6; i++) res = await post("feedback", body, headers);
    await expectApiError(res!, 429);
    expect(res!.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("GET /api/geocode", () => {
  async function freshGeocode() {
    vi.resetModules();
    return (await import("./geocode/route")).GET;
  }
  const search = (q: string, ip: string) =>
    new NextRequest(`http://localhost/api/geocode?q=${encodeURIComponent(q)}`, {
      headers: { "x-real-ip": ip },
    });

  it("answers an upstream failure with 502", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 503 }))
    );
    const GET = await freshGeocode();
    await expectApiError(await GET(search("Nowhere", "198.51.100.1")), 502);
  });

  it("answers 429 with Retry-After when the client is over its limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({}))
    );
    const GET = await freshGeocode();
    for (let i = 0; i < 40; i++) {
      expect((await GET(search(`Place ${i}`, "198.51.100.2"))).status).toBe(200);
    }
    const res = await GET(search("Place 40", "198.51.100.2"));
    await expectApiError(res, 429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type SendResult = { data: unknown; error: { name: string; message: string } | null };

const resend = vi.hoisted(() => ({
  apiKeys: [] as string[],
  sent: [] as Record<string, unknown>[],
  impl: async (): Promise<SendResult> => ({ data: { id: "email_1" }, error: null }),
}));

// Fake Resend client: never touches the network.
vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: (payload: Record<string, unknown>) => {
        resend.sent.push(payload);
        return resend.impl();
      },
    };
    constructor(apiKey: string) {
      resend.apiKeys.push(apiKey);
    }
  },
}));

import { POST } from "./route";

const VALID_BODY = { type: "bug", message: "The chart does not load", email: "me@example.com" };

// The route's rate limiters live in module scope, so every test gets its own IP.
let ipCounter = 0;
const nextIp = () => `10.0.16.${++ipCounter}`;

function request(body: unknown, ip: string | null = nextIp()) {
  return new Request("http://localhost/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json", ...(ip ? { "x-real-ip": ip } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/feedback", () => {
  beforeEach(() => {
    resend.apiKeys = [];
    resend.sent = [];
    resend.impl = async () => ({ data: { id: "email_1" }, error: null });
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "inbox@example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns 429 with Retry-After after 5 requests from one IP in the window", async () => {
    const ip = nextIp();
    for (let i = 0; i < 5; i++) {
      expect((await POST(request(VALID_BODY, ip))).status).toBe(200);
    }

    const response = await POST(request(VALID_BODY, ip));
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await response.json()).toEqual({ error: expect.stringMatching(/\S/) });
    expect(resend.sent).toHaveLength(5);

    // Other callers are unaffected.
    expect((await POST(request(VALID_BODY))).status).toBe(200);
  });

  it("gives requests without an IP a smaller shared allowance", async () => {
    expect((await POST(request(VALID_BODY, null))).status).toBe(200);
    expect((await POST(request(VALID_BODY, null))).status).toBe(200);
    expect((await POST(request(VALID_BODY, null))).status).toBe(429);
  });

  it.each([
    ["malformed JSON", "{not json"],
    ["an unknown type", { ...VALID_BODY, type: "praise" }],
    ["a too-short message", { ...VALID_BODY, message: "hi" }],
    ["a missing message", { type: "bug" }],
  ])("returns 400 for %s", async (_label, body) => {
    const response = await POST(request(body));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid request" });
    expect(resend.sent).toEqual([]);
  });

  it.each(["RESEND_API_KEY", "FEEDBACK_TO_EMAIL"])("returns 503 when %s is missing", async (name) => {
    vi.stubEnv(name, "");
    const response = await POST(request(VALID_BODY));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Feedback not configured" });
    expect(resend.apiKeys).toEqual([]);
    expect(resend.sent).toEqual([]);
  });

  it("returns 500 when Resend reports an error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    resend.impl = async () => ({ data: null, error: { name: "application_error", message: "boom" } });
    const response = await POST(request(VALID_BODY));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not send feedback" });
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 500 when the Resend call throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    resend.impl = async () => {
      throw new Error("network down");
    };
    const response = await POST(request(VALID_BODY));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not send feedback" });
  });

  it("sends the feedback email and returns ok", async () => {
    const response = await POST(request(VALID_BODY));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(resend.apiKeys).toEqual(["re_test_key"]);
    expect(resend.sent).toHaveLength(1);
    expect(resend.sent[0]).toMatchObject({
      to: "inbox@example.com",
      subject: "[Phase] Bug Report",
      replyTo: "me@example.com",
    });
    expect(resend.sent[0].text).toContain("The chart does not load");
  });
});

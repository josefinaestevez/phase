import { describe, expect, it } from "vitest";
import { MAX_FEEDBACK_LENGTH, feedbackRequestSchema, geocodeResponseSchema, summaryResponseSchema } from "./schemas";

describe("summaryResponseSchema", () => {
  const valid = {
    headline: "A day for honest talks",
    summary: "One. Two. Three.",
    themes: ["clarity", "patience"],
    gentle_suggestion: "Write down one thing you want to say.",
  };

  it("accepts a well-formed summary", () => {
    expect(summaryResponseSchema.parse(valid)).toEqual(valid);
  });

  it("defaults missing optional fields", () => {
    expect(summaryResponseSchema.parse({ summary: "Only a summary." })).toEqual({
      headline: "",
      summary: "Only a summary.",
      themes: [],
      gentle_suggestion: "",
    });
  });

  it("trims text, drops empty themes and keeps at most three", () => {
    const parsed = summaryResponseSchema.parse({
      ...valid,
      headline: "  Spaced  ",
      themes: ["a", " ", "b", "c", "d"],
    });
    expect(parsed.headline).toBe("Spaced");
    expect(parsed.themes).toEqual(["a", "b", "c"]);
  });

  it("drops duplicate themes, ignoring case, before capping", () => {
    const parsed = summaryResponseSchema.parse({
      ...valid,
      themes: ["Rest", "rest ", "REST", "focus", "Focus", "care", "play"],
    });
    expect(parsed.themes).toEqual(["Rest", "focus", "care"]);
  });

  it("truncates overlong text", () => {
    const parsed = summaryResponseSchema.parse({ ...valid, summary: "x".repeat(5000) });
    expect(parsed.summary).toHaveLength(1000);
  });

  it("ignores unknown fields", () => {
    expect(summaryResponseSchema.parse({ ...valid, extra: "ignored" })).not.toHaveProperty("extra");
  });

  it.each([
    ["a missing summary", { headline: "Hi" }],
    ["a blank summary", { summary: "   " }],
    ["a non-string summary", { summary: 42 }],
    ["a non-object", "summary"],
  ])("rejects %s", (_case, value) => {
    expect(summaryResponseSchema.safeParse(value).success).toBe(false);
  });
});

describe("feedbackRequestSchema", () => {
  it("trims the message and accepts a missing email", () => {
    expect(feedbackRequestSchema.parse({ type: "idea", message: "  Add dark mode  " })).toEqual({
      type: "idea",
      message: "Add dark mode",
    });
  });

  it("strips line breaks from the email and drops it when blank", () => {
    const base = { type: "bug", message: "Broken" } as const;
    expect(feedbackRequestSchema.parse({ ...base, email: "me@example.com\r\nBcc: x@y.com" }).email).toBe(
      "me@example.com Bcc: x@y.com"
    );
    expect(feedbackRequestSchema.parse({ ...base, email: "  " }).email).toBeUndefined();
  });

  it.each([
    ["an unknown type", { type: "praise", message: "Hello" }],
    ["a short message", { type: "bug", message: " hi " }],
    ["a message over the form's limit", { type: "bug", message: "a".repeat(MAX_FEEDBACK_LENGTH + 1) }],
    ["an email over 254 characters", { type: "bug", message: "Hello", email: "a".repeat(255) }],
  ])("rejects %s", (_case, body) => {
    expect(feedbackRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe("geocodeResponseSchema", () => {
  const place = { placeId: 1, displayName: "Paris", lat: 48.8, lon: 2.3 };

  it("accepts the places /api/geocode answers", () => {
    expect(geocodeResponseSchema.parse([place])).toEqual([place]);
  });

  it.each([
    ["an error body", { error: "Place search is unavailable." }],
    ["a place without a name", [{ ...place, displayName: undefined }]],
    ["a coordinate that isn't a number", [{ ...place, lat: null }]],
  ])("rejects %s", (_case, value) => {
    expect(geocodeResponseSchema.safeParse(value).success).toBe(false);
  });
});

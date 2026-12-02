import { describe, expect, it } from "vitest";
import { summaryResponseSchema } from "./schemas";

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

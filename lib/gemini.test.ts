import { describe, expect, it } from "vitest";
import { parseModelJson } from "./gemini";

describe("parseModelJson", () => {
  it("parses plain JSON", () => {
    expect(parseModelJson('{"questions":["a"]}')).toEqual({ questions: ["a"] });
  });

  it("strips code fences", () => {
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson('```\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("removes trailing commas", () => {
    expect(parseModelJson('{"a":[1,2,],"b":{"c":3,},}')).toEqual({ a: [1, 2], b: { c: 3 } });
  });

  it("leaves string values containing comma-bracket sequences intact", () => {
    expect(parseModelJson('{"a":"x, ]","b":["y ,}"]}')).toEqual({ a: "x, ]", b: ["y ,}"] });
  });

  it("throws on non-JSON output", () => {
    expect(() => parseModelJson("Sorry, I can't help with that.")).toThrow(SyntaxError);
  });
});

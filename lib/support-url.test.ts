import { describe, expect, it } from "vitest";
import { supportUrl } from "./support-url";

describe("supportUrl", () => {
  it("returns an https URL, trimmed", () => {
    expect(supportUrl(" https://ko-fi.com/phase ")).toBe("https://ko-fi.com/phase");
  });

  it("completes an address that is missing the slashes", () => {
    expect(supportUrl("https:ko-fi.com/phase")).toBe("https://ko-fi.com/phase");
  });

  it.each([undefined, "", "  ", "ko-fi.com/phase", "http://ko-fi.com/phase", "javascript:alert(1)"])(
    "returns null for %j",
    (value) => {
      expect(supportUrl(value)).toBeNull();
    }
  );
});

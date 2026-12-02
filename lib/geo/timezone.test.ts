import { describe, expect, it } from "vitest";
import { getUtcOffsetHours, resolveTimezone } from "./timezone";

describe("getUtcOffsetHours", () => {
  it("returns 0 for UTC", () => {
    expect(getUtcOffsetHours("UTC", new Date("2024-01-15T12:00:00Z"))).toBe(0);
  });

  it("accounts for daylight saving time", () => {
    expect(getUtcOffsetHours("America/New_York", new Date("2024-01-15T12:00:00Z"))).toBe(-5);
    expect(getUtcOffsetHours("America/New_York", new Date("2024-07-15T12:00:00Z"))).toBe(-4);
  });

  it("handles fractional offsets", () => {
    expect(getUtcOffsetHours("Asia/Kolkata", new Date("2024-01-15T12:00:00Z"))).toBe(5.5);
    expect(getUtcOffsetHours("Asia/Kathmandu", new Date("2024-01-15T12:00:00Z"))).toBe(5.75);
    expect(getUtcOffsetHours("America/St_Johns", new Date("2024-01-15T12:00:00Z"))).toBe(-3.5);
  });
});

describe("resolveTimezone", () => {
  it("resolves the IANA zone for coordinates", () => {
    expect(resolveTimezone(-34.6037, -58.3816)).toBe("America/Argentina/Buenos_Aires");
  });
});

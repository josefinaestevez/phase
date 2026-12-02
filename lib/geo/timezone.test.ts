import { describe, expect, it } from "vitest";
import { getUtcOffsetHours, resolveTimezone, zonedTimeToUtc } from "./timezone";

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

describe("zonedTimeToUtc", () => {
  const utc = (date: string, time: string, timezone: string) =>
    zonedTimeToUtc(date, time, timezone).toISOString();

  it("uses the offset in effect at the birth instant, not a nearby one", () => {
    expect(utc("2024-03-10", "03:30", "America/New_York")).toBe("2024-03-10T07:30:00.000Z");
    expect(utc("2024-03-10", "01:30", "America/New_York")).toBe("2024-03-10T06:30:00.000Z");
    expect(utc("2024-04-07", "03:30", "Australia/Sydney")).toBe("2024-04-06T17:30:00.000Z");
    expect(utc("2024-04-07", "01:30", "Australia/Sydney")).toBe("2024-04-06T14:30:00.000Z");
  });

  it("resolves ambiguous fall-back times to the earlier instant", () => {
    expect(utc("2024-11-03", "01:30", "America/New_York")).toBe("2024-11-03T05:30:00.000Z");
    expect(utc("2024-04-07", "02:30", "Australia/Sydney")).toBe("2024-04-06T15:30:00.000Z");
  });

  it("shifts skipped spring-forward times forward by the gap", () => {
    expect(utc("2024-03-10", "02:30", "America/New_York")).toBe("2024-03-10T07:30:00.000Z");
    expect(utc("2024-10-06", "02:30", "Australia/Sydney")).toBe("2024-10-05T16:30:00.000Z");
  });

  it("handles half-hour zones with and without DST", () => {
    expect(utc("2024-06-15", "14:30", "Asia/Kolkata")).toBe("2024-06-15T09:00:00.000Z");
    expect(utc("2024-04-07", "02:30", "Australia/Adelaide")).toBe("2024-04-06T16:00:00.000Z");
    expect(utc("2024-04-07", "03:30", "Australia/Adelaide")).toBe("2024-04-06T18:00:00.000Z");
  });

  it("handles historical offsets with seconds", () => {
    expect(utc("1960-06-15", "12:00", "Africa/Monrovia")).toBe("1960-06-15T12:44:30.000Z");
  });

  it("handles local times on the previous UTC day", () => {
    expect(utc("2024-01-01", "00:15", "Pacific/Kiritimati")).toBe("2023-12-31T10:15:00.000Z");
  });
});

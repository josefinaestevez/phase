import { describe, expect, it } from "vitest";
import { isValidCalendarDate, validateTransitRequest } from "./validation";

describe("isValidCalendarDate", () => {
  it("accepts real dates, including leap days", () => {
    expect(isValidCalendarDate("1990-06-15")).toBe(true);
    expect(isValidCalendarDate("2000-02-29")).toBe(true);
  });

  it("rejects dates that do not exist", () => {
    expect(isValidCalendarDate("1990-02-30")).toBe(false);
    expect(isValidCalendarDate("1900-02-29")).toBe(false);
    expect(isValidCalendarDate("1990-13-01")).toBe(false);
  });

  it("rejects other formats", () => {
    expect(isValidCalendarDate("15/06/1990")).toBe(false);
    expect(isValidCalendarDate("1990-6-15")).toBe(false);
    expect(isValidCalendarDate("1990-06-15T00:00:00Z")).toBe(false);
  });
});

describe("validateTransitRequest", () => {
  const valid = { birthDate: "1990-06-15", birthPlace: "Buenos Aires" };

  it("accepts a minimal request", () => {
    expect(validateTransitRequest(valid)).toEqual({ ok: true, data: valid });
  });

  it("accepts a full request", () => {
    const body = { ...valid, birthTime: "23:59", lat: -34.6, lon: -58.38 };
    expect(validateTransitRequest(body)).toEqual({ ok: true, data: body });
  });

  it.each([
    [null, "Invalid request body."],
    [{ birthDate: "1990-06-15" }, "birthDate and birthPlace are required."],
    [{ ...valid, birthPlace: "  " }, "birthDate and birthPlace are required."],
    [{ ...valid, birthDate: "1990-02-30" }, "birthDate must be a valid date"],
    [{ ...valid, birthTime: "24:00" }, "birthTime must be in HH:MM format"],
    [{ ...valid, birthTime: "12:60" }, "birthTime must be in HH:MM format"],
    [{ ...valid, birthTime: "9:30" }, "birthTime must be in HH:MM format"],
    [{ ...valid, lat: 10 }, "lat and lon must be provided together."],
    [{ ...valid, lat: 90.1, lon: 0 }, "lat must be a number between -90 and 90."],
    [{ ...valid, lat: "10", lon: 0 }, "lat must be a number between -90 and 90."],
    [{ ...valid, lat: 0, lon: -180.5 }, "lon must be a number between -180 and 180."],
  ])("rejects %j", (body, message) => {
    const result = validateTransitRequest(body);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(message);
  });
});

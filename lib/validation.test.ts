import { find } from "geo-tz";
import { describe, expect, it, vi } from "vitest";
import { isValidCalendarDate, validateTransitRequest } from "./validation";

vi.mock("geo-tz", { spy: true });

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
    expect(validateTransitRequest(body)).toEqual({
      ok: true,
      data: { ...body, timezone: "America/Argentina/Buenos_Aires" },
    });
  });

  it("accepts January 1, 1800 and rejects the previous day", () => {
    expect(validateTransitRequest({ ...valid, birthDate: "1800-01-01" }).ok).toBe(true);
    expect(validateTransitRequest({ ...valid, birthDate: "1799-12-31", language: "es" })).toEqual({
      ok: false,
      field: "birthDate",
      birthDateError: "tooEarly",
      error: "La fecha de nacimiento debe ser el 1 de enero de 1800 o posterior.",
    });
  });

  it.each([
    ["2026-12-05T00:30:00Z", "2026-12-04", "2026-12-05", -34.6, -58.38],
    ["2026-12-05T23:30:00Z", "2026-12-06", "2026-12-07", 35.68, 139.69],
    ["2026-12-05T23:30:00Z", "2026-12-05", "2026-12-06", undefined, undefined],
  ])("uses the birthplace's day at %s, or UTC without coordinates", (instant, today, tomorrow, lat, lon) => {
    const now = new Date(instant);
    const body = { ...valid, lat, lon, timezone: "Etc/GMT-14" };
    expect(validateTransitRequest({ ...body, birthDate: today }, now).ok).toBe(true);
    expect(validateTransitRequest({ ...body, birthDate: tomorrow }, now)).toMatchObject({
      ok: false,
      field: "birthDate",
      birthDateError: "future",
    });
  });

  it("uses UTC for validation and calculation when a resolved zone isn't supported by Intl", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      vi.mocked(find).mockReturnValueOnce(["Not/AZone"]).mockReturnValueOnce(["Not/AZone"]);
      const now = new Date("2026-12-05T23:30:00Z");
      const body = { ...valid, lat: -34.6, lon: -58.38 };
      expect(validateTransitRequest({ ...body, birthDate: "2026-12-05" }, now)).toEqual({
        ok: true,
        data: { ...body, birthDate: "2026-12-05" },
      });
      expect(validateTransitRequest({ ...body, birthDate: "2026-12-06" }, now)).toMatchObject({
        ok: false,
        birthDateError: "future",
      });
    } finally {
      log.mockRestore();
    }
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

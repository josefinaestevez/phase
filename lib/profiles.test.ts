import { describe, expect, it } from "vitest";
import { parseProfiles, profileBirthData, profileFields, profileLabel, sameBirthDetails } from "@/lib/profiles";
import { validateTransitRequest } from "@/lib/validation";

const row = {
  id: "8f8a3c1e-2b1d-4c5e-9f00-1a2b3c4d5e6f",
  name: "Alex",
  is_self: false,
  birth_date: "1990-06-15",
  birth_time: "14:30:00",
  birth_place: "Buenos Aires, Argentina",
  lat: -34.6,
  lon: -58.38,
  updated_at: "2026-12-04T19:00:00+00:00",
};

describe("saved profiles", () => {
  it("lists the account owner first, then others by name, dropping malformed rows", () => {
    const me = { ...row, id: "1f8a3c1e-2b1d-4c5e-9f00-1a2b3c4d5e6f", name: "Me", is_self: true };
    const bea = { ...row, id: "2f8a3c1e-2b1d-4c5e-9f00-1a2b3c4d5e6f", name: "Bea" };
    expect(parseProfiles([row, { ...row, lat: 200 }, bea, me]).map((p) => p.name)).toEqual(["Me", "Alex", "Bea"]);
    expect(parseProfiles(null)).toEqual([]);
  });

  it("turns a saved profile back into form data, trimming seconds and treating no time as unknown", () => {
    const [profile] = parseProfiles([row]);
    expect(profileBirthData(profile)).toEqual({
      birthDate: "1990-06-15", birthTime: "14:30", birthPlace: "Buenos Aires, Argentina", lat: -34.6, lon: -58.38,
    });
    expect(profileBirthData({ ...profile, birth_time: null }).birthTime).toBeUndefined();
  });

  it("only writes complete details with a name, never a timezone", () => {
    const data = { birthDate: "1990-06-15", birthPlace: "Lima", lat: -12, lon: -77, timezone: "America/Lima" };
    expect(profileFields(data, "  Sam ")).toEqual({
      name: "Sam", birth_date: "1990-06-15", birth_time: null, birth_place: "Lima", lat: -12, lon: -77,
    });
    expect(profileFields(data, "   ")).toBeNull();
    expect(profileFields({ ...data, lat: undefined }, "Sam")).toBeNull();
  });

  it("links a reading to a person only when the submitted details are theirs", () => {
    const saved = profileBirthData(parseProfiles([row])[0]);
    expect(sameBirthDetails(saved, { ...saved })).toBe(true);
    expect(sameBirthDetails({ ...saved, birthTime: undefined }, { ...saved, birthTime: "" })).toBe(true);
    expect(sameBirthDetails(saved, { ...saved, birthDate: "1991-06-15" })).toBe(false);
    expect(sameBirthDetails(saved, { ...saved, birthTime: undefined })).toBe(false);
  });

  it.each(["0100-01-01", "2999-01-01"])("keeps a legacy profile dated %s available for correction", (birth_date) => {
    const [legacy] = parseProfiles([{ ...row, birth_date }]);
    const prefilled = profileBirthData(legacy);
    expect(prefilled.birthDate).toBe(birth_date);
    expect(validateTransitRequest(prefilled)).toMatchObject({ ok: false, field: "birthDate" });

    const corrected = { ...prefilled, birthDate: "1800-01-01" };
    expect(validateTransitRequest(corrected).ok).toBe(true);
    expect(profileFields(corrected, legacy.name)).toMatchObject({ birth_date: "1800-01-01" });
  });

  it("shows people by the name they were saved with, marking the reader's own", () => {
    expect(profileLabel({ name: "Alex", is_self: false }, "en")).toBe("Alex");
    expect(profileLabel({ name: "Josefina", is_self: true }, "en")).toBe("Josefina (you)");
    expect(profileLabel({ name: "Josefina", is_self: true }, "es")).toBe("Josefina (tú)");
    // Saved before names were editable: still "Me", in the current language.
    expect(profileLabel({ name: "Me", is_self: true }, "es")).toBe("Yo");
  });
});

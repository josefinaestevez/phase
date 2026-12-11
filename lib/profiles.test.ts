import { describe, expect, it } from "vitest";
import {
  NEW_PROFILE,
  UNSAVED_RESULTS,
  isDefaultMeName,
  parseProfiles,
  personSwitcherState,
  profileBirthData,
  profileEdit,
  profileFields,
  profileLabel,
  profileUpdateOutcome,
  sameBirthDetails,
} from "@/lib/profiles";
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

  it("reads the solar return place kept on a person, a malformed one counting as the birthplace", () => {
    const barcelona = { displayName: "Barcelona, Spain", lat: 41.39, lon: 2.17 };
    const parse = (place: unknown) => parseProfiles([{ ...row, solar_return_place: place }])[0]?.solar_return_place;
    expect(parse(barcelona)).toEqual(barcelona);
    expect(parse(null)).toBeNull();
    expect(parse({ displayName: "Nowhere", lat: 120, lon: 0 })).toBeNull();
    expect(parse("Barcelona")).toBeNull();
    expect(parseProfiles([row])[0].solar_return_place).toBeUndefined();
  });

  it("turns a saved profile back into form data, trimming seconds and treating no time as unknown", () => {
    const [profile] = parseProfiles([row]);
    expect(profileBirthData(profile)).toEqual({
      birthDate: "1990-06-15",
      birthTime: "14:30",
      birthPlace: "Buenos Aires, Argentina",
      lat: -34.6,
      lon: -58.38,
    });
    expect(profileBirthData({ ...profile, birth_time: null }).birthTime).toBeUndefined();
  });

  it("only writes complete details with a name, never a timezone", () => {
    const data = { birthDate: "1990-06-15", birthPlace: "Lima", lat: -12, lon: -77, timezone: "America/Lima" };
    expect(profileFields(data, "  Sam ")).toEqual({
      name: "Sam",
      birth_date: "1990-06-15",
      birth_time: null,
      birth_place: "Lima",
      lat: -12,
      lon: -77,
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

describe("personSwitcherState", () => {
  const people = ["alex", "sam"];

  it("shows the current person with nothing to apply until someone else is picked", () => {
    expect(personSwitcherState(people, "alex")).toEqual({ current: "alex", selected: "alex", canShow: false });
    expect(personSwitcherState(people, "alex", { on: "alex", id: "sam" })).toEqual({
      current: "alex",
      selected: "sam",
      canShow: true,
    });
    expect(personSwitcherState(people, "alex", { on: "alex", id: NEW_PROFILE })).toMatchObject({
      selected: NEW_PROFILE,
      canShow: true,
    });
    // Picking the current person again (e.g. arrowing back) leaves nothing to apply.
    expect(personSwitcherState(people, "alex", { on: "alex", id: "alex" })).toMatchObject({
      selected: "alex",
      canShow: false,
    });
  });

  it("treats results for unsaved details as their own, unpickable option", () => {
    expect(personSwitcherState(people, undefined)).toEqual({
      current: UNSAVED_RESULTS,
      selected: UNSAVED_RESULTS,
      canShow: false,
    });
    expect(personSwitcherState(people, "deleted")).toMatchObject({ current: UNSAVED_RESULTS, canShow: false });
    expect(personSwitcherState(people, undefined, { on: UNSAVED_RESULTS, id: "sam" })).toMatchObject({
      selected: "sam",
      canShow: true,
    });
  });

  it("drops a pick once the results change or the picked person is gone", () => {
    // Switched to Sam: the pick made on Alex's results no longer applies.
    expect(personSwitcherState(people, "sam", { on: "alex", id: NEW_PROFILE })).toEqual({
      current: "sam",
      selected: "sam",
      canShow: false,
    });
    expect(personSwitcherState(["alex"], "alex", { on: "alex", id: "sam" })).toMatchObject({
      selected: "alex",
      canShow: false,
    });
  });
});

describe("profileEdit", () => {
  const [alex] = parseProfiles([row]);
  const same = profileBirthData(alex);
  const self = { ...alex, is_self: true, name: "Jo" };
  /** The fields an edit writes, failing the test if it was rejected. */
  const changes = (edit: ReturnType<typeof profileEdit>) => {
    if ("invalid" in edit) throw new Error(`rejected: ${edit.invalid}`);
    return edit.changes;
  };

  it("writes every field for a rename, as shown, and says the details are unchanged", () => {
    // Writing the stored details again doesn't fire the trigger; it only overwrites a change made
    // in another tab since the list was loaded.
    expect(profileEdit(alex, same, "  Alexandra ", "Me")).toEqual({
      changes: profileFields(same, "Alexandra"),
      detailsChanged: false,
      unchanged: false,
    });
    expect(profileEdit(alex, same, "Alex", "Me")).toMatchObject({ unchanged: true });
  });

  it.each([
    ["date", { birthDate: "1991-06-15" }],
    ["time", { birthTime: "09:00" }],
    ["unknown time", { birthTime: undefined }],
    ["place", { birthPlace: "Córdoba, Argentina", lat: -31.4, lon: -64.18 }],
  ] as const)("flags a changed %s, which unlinks old readings", (_, change) => {
    const edit = profileEdit(alex, { ...same, ...change }, "Alex", "Me");
    expect(edit).toMatchObject({ detailsChanged: true, unchanged: false });
    expect(changes(edit)).toEqual(profileFields({ ...same, ...change }, "Alex"));
  });

  it("validates like a save from the form, naming the field to fix", () => {
    expect(profileEdit(alex, same, "   ", "Me")).toEqual({ invalid: "name" });
    expect(profileEdit(alex, { ...same, birthDate: "1799-12-31" }, "Alex", "Me")).toEqual({ invalid: "birthDate" });
    expect(profileEdit(alex, { ...same, birthDate: "1990-02-30" }, "Alex", "Me")).toEqual({ invalid: "birthDate" });
    expect(profileEdit(alex, { ...same, lat: undefined }, "Alex", "Me")).toEqual({ invalid: "birthPlace" });
  });

  it("keeps places within 1000 characters and names within 80", () => {
    expect(changes(profileEdit(alex, { ...same, birthPlace: "x".repeat(1200) }, "Alex", "Me"))).toMatchObject({
      birth_place: "x".repeat(1000),
    });
    expect(changes(profileEdit(alex, same, "y".repeat(100), "Me")).name).toHaveLength(80);
  });

  it("lets the reader's own details go unnamed, keeping or giving them the default name", () => {
    expect(changes(profileEdit(self, same, " ", "Yo")).name).toBe("Yo");
    expect(profileEdit({ ...self, name: "Me" }, same, "", "Yo")).toMatchObject({ unchanged: true });
    expect(changes(profileEdit({ ...self, name: "Me" }, same, "Jo", "Yo")).name).toBe("Jo");
  });

  it("tells a saved update from a taken name, a person no longer saved and other failures", () => {
    expect(profileUpdateOutcome(null, [{ id: alex.id }])).toBe("saved");
    expect(profileUpdateOutcome({ code: "23505" }, null)).toBe("taken");
    // No row matched: deleted meanwhile (e.g. in another tab), so nothing was saved.
    expect(profileUpdateOutcome(null, [])).toBe("gone");
    expect(profileUpdateOutcome({ code: "42501" }, null)).toBe("failed");
    expect(profileUpdateOutcome(null, null)).toBe("failed");
  });

  it("recognises the default name in either language", () => {
    expect(isDefaultMeName("Me")).toBe(true);
    expect(isDefaultMeName("Yo")).toBe(true);
    expect(isDefaultMeName("Jo")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { synastryErrorBody, validateSynastryRequest } from "./synastry-request";

const valid = { birthDate: "1990-06-15", birthPlace: "Paris", birthTime: "14:30", lat: 48.8566, lon: 2.3522 };

describe("validateSynastryRequest", () => {
  it("accepts two people's details and resolves their timezones", () => {
    const result = validateSynastryRequest({ a: valid, b: { ...valid, birthTime: undefined } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.a.timezone).toBe("Europe/Paris");
    expect(result.b.birthTime).toBeUndefined();
  });

  it.each([
    ["a non-object body", 42, undefined],
    ["a missing first person", { b: valid }, "a"],
    ["a missing second person", { a: valid }, "b"],
    ["a second person that isn't an object", { a: valid, b: "Paris" }, "b"],
  ])("rejects %s", (_case, body, person) => {
    const result = validateSynastryRequest(body);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.person).toBe(person);
    expect(result.field).toBeUndefined();
  });

  it("names whose details are rejected, and the field, in the request's language", () => {
    const result = validateSynastryRequest({ a: valid, b: { ...valid, birthDate: "2999-01-01" }, language: "es" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(synastryErrorBody(result)).toEqual({
      error: expect.stringMatching(/fecha de nacimiento/),
      field: "birthDate",
      birthDateError: "future",
      birthPlaceError: undefined,
      person: "b",
    });
  });
});

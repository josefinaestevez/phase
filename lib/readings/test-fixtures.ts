import type { Profile } from "@/lib/profiles";
import type { BirthData } from "@/types";

/** Test people and birth details for the readings rules. */
export function person(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "1f8a3c1e-2b1d-4c5e-9f00-1a2b3c4d5e6f",
    name: "Jo",
    is_self: true,
    birth_date: "1990-06-15",
    birth_time: "14:30:00",
    birth_place: "Buenos Aires, Argentina",
    lat: -34.6,
    lon: -58.38,
    updated_at: "2026-12-04T19:00:00+00:00",
    ...overrides,
  };
}

export const me = person();
export const alex = person({
  id: "2f8a3c1e-2b1d-4c5e-9f00-1a2b3c4d5e6f",
  name: "Alex",
  is_self: false,
  birth_date: "1985-01-02",
  birth_time: null,
});

/** My details as the form submits them. */
export const myDetails: BirthData = {
  birthDate: "1990-06-15",
  birthTime: "14:30",
  birthPlace: "Buenos Aires, Argentina",
  lat: -34.6,
  lon: -58.38,
};
export const alexDetails: BirthData = {
  birthDate: "1985-01-02",
  birthPlace: "Buenos Aires, Argentina",
  lat: -34.6,
  lon: -58.38,
};
export const newDetails: BirthData = {
  birthDate: "2000-03-04",
  birthTime: "08:00",
  birthPlace: "Lima, Peru",
  lat: -12,
  lon: -77,
};

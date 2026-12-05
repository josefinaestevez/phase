import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { POST } from "./route";
import type { TransitResponse } from "@/types";

it.each([
  [{ birthDate: "0099-01-01" }, "birthDate"],
  [{ birthTime: "24:00" }, "birthTime"],
  [{ lat: 10 }, "birthPlace"],
])("returns a stable validation field for %j", async (invalid, field) => {
  const response = await POST(new NextRequest("http://localhost/api/transits", {
    method: "POST",
    body: JSON.stringify({ birthDate: "1990-06-15", birthPlace: "Buenos Aires", ...invalid }),
  }));
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ field, error: expect.any(String) });
});

it("rejects a future birth date with a localized field error", async () => {
  const response = await POST(new NextRequest("http://localhost/api/transits", {
    method: "POST",
    body: JSON.stringify({ birthDate: "2999-01-01", birthPlace: "Buenos Aires", language: "es" }),
  }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: "La fecha de nacimiento no puede ser posterior a hoy en el lugar de nacimiento.",
    field: "birthDate",
    birthDateError: "future",
  });
});

it.each([
  ["1980-02-19", "Sun", "Aquarius"],
  ["1981-04-17", "Venus", "Aries"],
])("keeps the natal position below 30° (%s, %s)", async (birthDate, planet, sign) => {
  const response = await POST(new NextRequest("http://localhost/api/transits", {
    method: "POST",
    body: JSON.stringify({ birthDate, birthPlace: "x", lat: 0, lon: 0 }),
  }));
  expect(response.status).toBe(200);
  const { data }: TransitResponse = await response.json();
  expect(data?.provider).toBe("ephemeris");
  const position = data?.natalPositions.find((position) => position.planet === planet);
  expect(position?.sign).toBe(sign);
  expect(position?.degreeInSign).toBeGreaterThanOrEqual(29);
  expect(position?.degreeInSign).toBeLessThan(30);
});

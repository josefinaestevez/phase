import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { POST } from "./route";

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

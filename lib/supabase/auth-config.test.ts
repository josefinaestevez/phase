import { expect, it } from "vitest";
import { authCookieOptions } from "./cookie-options";
import { isSupabasePublishableKey } from "./key";

it.each([
  ["http://localhost:3000", false],
  ["http://127.0.0.1:3000", false],
  ["http://[::1]:3000", false],
  ["https://localhost:3000", true],
  ["https://phase.example", true],
  ["http://phase.example", true],
])("sets the secure cookie flag for %s to %s", (url, secure) => {
  expect(authCookieOptions(new URL(url))).toEqual({ secure });
});

it("accepts only the publishable key format", () => {
  expect(isSupabasePublishableKey("sb_publishable_fixture")).toBe(true);
  expect(isSupabasePublishableKey("sb_secret_fixture")).toBe(false);
  expect(isSupabasePublishableKey("fixture.jwt.value")).toBe(false);
  expect(isSupabasePublishableKey(undefined)).toBe(false);
});

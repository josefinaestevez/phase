import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { confirmedUser, isConfirmed, isEmailNotConfirmed, sessionState } from "./session-state";

const confirmed = { id: "u", email_confirmed_at: "2026-01-01T00:00:00Z" };
const unconfirmed = { id: "u" };

describe("sessionState", () => {
  it("is signed in with a user", () => {
    expect(sessionState({ user: confirmed, error: null })).toBe("signedIn");
  });

  // Defence in depth for #189, should "Confirm email" ever be off.
  it("is signed out with a user whose email isn't confirmed", () => {
    expect(sessionState({ user: unconfirmed, error: null })).toBe("signedOut");
    expect(sessionState({ user: { ...unconfirmed, email_confirmed_at: null }, error: null })).toBe("signedOut");
  });

  it("is signed out without a session", () => {
    expect(sessionState({ user: null, error: null })).toBe("signedOut");
    expect(sessionState({ user: null, error: new AuthSessionMissingError() })).toBe("signedOut");
  });

  it.each([400, 401, 403, 404])("is signed out when Auth refuses the session (%i)", (status) => {
    expect(sessionState({ user: null, error: new AuthApiError("refused", status, undefined) })).toBe("signedOut");
  });

  it("is unknown when Auth can't answer", () => {
    expect(sessionState({ user: null, error: new AuthRetryableFetchError("offline", 0) })).toBe("unknown");
    expect(sessionState({ user: null, error: new AuthApiError("down", 503, undefined) })).toBe("unknown");
    expect(sessionState({ user: null, error: new AuthApiError("slow down", 429, undefined) })).toBe("unknown");
    expect(sessionState({ user: null, error: new Error("network") })).toBe("unknown");
  });
});

describe("confirmedUser", () => {
  it("keeps a user whose email is confirmed", () => {
    expect(confirmedUser(confirmed)).toBe(confirmed);
    expect(isConfirmed(confirmed)).toBe(true);
  });

  it.each([
    ["no confirmation", unconfirmed],
    ["a null confirmation", { id: "u", email_confirmed_at: null }],
    ["an empty confirmation", { id: "u", email_confirmed_at: "" }],
    ["no user", null],
    ["undefined", undefined],
  ])("drops %s", (_, user) => {
    expect(confirmedUser(user)).toBeNull();
    expect(isConfirmed(user)).toBe(false);
  });
});

describe("isEmailNotConfirmed", () => {
  it("recognizes Supabase's email_not_confirmed error", () => {
    expect(isEmailNotConfirmed(new AuthApiError("Email not confirmed", 400, "email_not_confirmed"))).toBe(true);
    expect(isEmailNotConfirmed({ code: "email_not_confirmed" })).toBe(true);
  });

  it.each([
    ["wrong credentials", new AuthApiError("Invalid login credentials", 400, "invalid_credentials")],
    ["a network failure", new AuthRetryableFetchError("offline", 0)],
    ["no error", null],
    ["a string", "email_not_confirmed"],
  ])("is false for %s", (_, error) => {
    expect(isEmailNotConfirmed(error)).toBe(false);
  });
});

import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { sessionState } from "./session-state";

describe("sessionState", () => {
  it("is signed in with a user", () => {
    expect(sessionState({ user: { id: "u" }, error: null })).toBe("signedIn");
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

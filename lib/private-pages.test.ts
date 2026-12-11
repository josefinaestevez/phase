import { describe, expect, it } from "vitest";
import { isPrivatePage, isSignInPath, signInHref } from "./private-pages";

describe("isPrivatePage", () => {
  it.each(["/journal", "/journal/abc", "/my-data", "/my-data/x"])("treats %s as private", (path) => {
    expect(isPrivatePage(path)).toBe(true);
  });

  it.each(["/", "/journalist", "/my-database", "/transits", "/sign-in", "/es/chart"])("leaves %s public", (path) => {
    expect(isPrivatePage(path)).toBe(false);
  });
});

describe("signInHref", () => {
  it("carries the page to return to, query included", () => {
    const url = new URL(signInHref("/journal/abc?page=2&x=a b"), "http://localhost");
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("next")).toBe("/journal/abc?page=2&x=a b");
    expect([...url.searchParams.keys()]).toEqual(["next"]);
  });
});

describe("isSignInPath", () => {
  it.each(["/sign-in", "/sign-in?next=/journal"])("recognizes %s", (path) => {
    expect(isSignInPath(path)).toBe(true);
  });

  it.each(["/", "/sign-in/x", "/journal?next=/sign-in"])("rejects %s", (path) => {
    expect(isSignInPath(path)).toBe(false);
  });
});

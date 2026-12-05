import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

function directives(csp: string) {
  return Object.fromEntries(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]));
}

describe("contentSecurityPolicy", () => {
  it("is same-origin by default and forbids framing, plugins and base changes", () => {
    const csp = directives(contentSecurityPolicy({ isDev: false }));
    expect(csp["default-src"]).toBe("'self'");
    expect(csp["script-src"]).toBe("'self' 'unsafe-inline'");
    expect(csp["connect-src"]).toBe("'self'");
    expect(csp["frame-ancestors"]).toBe("'none'");
    expect(csp["object-src"]).toBe("'none'");
    expect(csp["base-uri"]).toBe("'self'");
    expect(csp["form-action"]).toBe("'self'");
    expect(csp).toHaveProperty("upgrade-insecure-requests");
  });

  it("lets the browser reach the Supabase origin only", () => {
    const csp = directives(
      contentSecurityPolicy({ isDev: false, supabaseUrl: "https://abc.supabase.co/some/path" })
    );
    expect(csp["connect-src"]).toBe("'self' https://abc.supabase.co");
  });

  it("ignores a malformed Supabase URL", () => {
    const csp = directives(contentSecurityPolicy({ isDev: false, supabaseUrl: "not a url" }));
    expect(csp["connect-src"]).toBe("'self'");
  });

  it("allows eval and plain http only in development", () => {
    const csp = directives(contentSecurityPolicy({ isDev: true }));
    expect(csp["script-src"]).toBe("'self' 'unsafe-inline' 'unsafe-eval'");
    expect(csp).not.toHaveProperty("upgrade-insecure-requests");
  });
});

describe("securityHeaders", () => {
  it("sets nosniff, frame denial and a referrer policy alongside the CSP", () => {
    const headers = Object.fromEntries(securityHeaders({ isDev: false }).map((h) => [h.key, h.value]));
    expect(headers).toMatchObject({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  });
});

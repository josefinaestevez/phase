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
    expect(csp).not.toHaveProperty("frame-src");
  });

  it("lets the browser reach the Supabase origin only", () => {
    const csp = directives(
      contentSecurityPolicy({ isDev: false, supabaseUrl: "https://abc.supabase.co/some/path" })
    );
    expect(csp["connect-src"]).toBe("'self' https://abc.supabase.co");
  });

  it("keeps a local http Supabase reachable", () => {
    const csp = directives(contentSecurityPolicy({ isDev: false, supabaseUrl: "http://127.0.0.1:54321" }));
    expect(csp["connect-src"]).toBe("'self' http://127.0.0.1:54321");
    expect(csp).not.toHaveProperty("upgrade-insecure-requests");
  });

  it("ignores a malformed Supabase URL", () => {
    const csp = directives(contentSecurityPolicy({ isDev: false, supabaseUrl: "not a url" }));
    expect(csp["connect-src"]).toBe("'self'");
  });

  it("allows eval only in development", () => {
    const csp = directives(contentSecurityPolicy({ isDev: true }));
    expect(csp["script-src"]).toBe("'self' 'unsafe-inline' 'unsafe-eval'");
  });

  it("upgrades insecure requests only on Vercel deployments, which serve HTTPS", () => {
    expect(directives(contentSecurityPolicy({ isDev: false }))).not.toHaveProperty("upgrade-insecure-requests");
    for (const vercelEnv of ["production", "preview"]) {
      expect(directives(contentSecurityPolicy({ isDev: false, vercel: "1", vercelEnv }))).toHaveProperty(
        "upgrade-insecure-requests"
      );
    }
  });

  it("stays local over http when vercel env pull sets VERCEL=1 with VERCEL_ENV=development", () => {
    for (const isDev of [true, false]) {
      const csp = contentSecurityPolicy({ isDev, vercel: "1", vercelEnv: "development" });
      expect(directives(csp)).not.toHaveProperty("upgrade-insecure-requests");
      expect(csp).not.toContain("vercel");
    }
  });

  it("allows the Vercel Toolbar on preview deployments only", () => {
    const preview = directives(
      contentSecurityPolicy({ isDev: false, vercel: "1", vercelEnv: "preview", supabaseUrl: "https://abc.supabase.co" })
    );
    expect(preview["script-src"]).toBe("'self' 'unsafe-inline' https://vercel.live");
    expect(preview["connect-src"]).toBe("'self' https://abc.supabase.co https://vercel.live wss://ws-us3.pusher.com");
    expect(preview["frame-src"]).toBe("https://vercel.live");
    expect(preview["img-src"]).toBe("'self' data: blob: https://vercel.live https://vercel.com");
    expect(preview["font-src"]).toBe("'self' https://vercel.live https://assets.vercel.com");
    expect(preview["frame-ancestors"]).toBe("'none'");

    for (const options of [
      { isDev: false, vercel: "1", vercelEnv: "production" },
      { isDev: false, vercelEnv: "preview" },
      { isDev: true },
    ]) {
      expect(contentSecurityPolicy(options)).not.toContain("vercel");
    }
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

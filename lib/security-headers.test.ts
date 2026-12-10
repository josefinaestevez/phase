import { describe, expect, it } from "vitest";
import { API_CONTENT_SECURITY_POLICY, contentSecurityPolicy, createNonce, securityHeaders } from "./security-headers";

function directives(csp: string) {
  return Object.fromEntries(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]));
}

const base = { nonce: "abc", isDev: false };

describe("contentSecurityPolicy", () => {
  it("is same-origin by default and forbids framing, plugins and base changes", () => {
    const csp = directives(contentSecurityPolicy(base));
    expect(csp["default-src"]).toBe("'self'");
    expect(csp["connect-src"]).toBe("'self'");
    expect(csp["frame-ancestors"]).toBe("'none'");
    expect(csp["object-src"]).toBe("'none'");
    expect(csp["base-uri"]).toBe("'self'");
    expect(csp["form-action"]).toBe("'self'");
    expect(csp).not.toHaveProperty("frame-src");
  });

  it("allows only this request's inline scripts and styles in production", () => {
    const csp = directives(contentSecurityPolicy(base));
    expect(csp["script-src"]).toBe("'self' 'nonce-abc'");
    expect(csp["style-src"]).toBe("'self' 'nonce-abc'");
    expect(csp["style-src-attr"]).toBe("'unsafe-inline'");
  });

  it("never allows inline scripts or eval outside development", () => {
    for (const options of [
      base,
      { ...base, vercel: "1", vercelEnv: "production" },
      { ...base, vercel: "1", vercelEnv: "preview" },
    ]) {
      const scripts = directives(contentSecurityPolicy(options))["script-src"];
      expect(scripts).not.toContain("'unsafe-inline'");
      expect(scripts).not.toContain("'unsafe-eval'");
    }
  });

  it("uses the nonce it is given", () => {
    expect(directives(contentSecurityPolicy({ ...base, nonce: "xyz" }))["script-src"]).toBe("'self' 'nonce-xyz'");
  });

  it("lets the browser reach the Supabase origin only", () => {
    const csp = directives(contentSecurityPolicy({ ...base, supabaseUrl: "https://abc.supabase.co/some/path" }));
    expect(csp["connect-src"]).toBe("'self' https://abc.supabase.co");
  });

  it("keeps a local http Supabase reachable", () => {
    const csp = directives(contentSecurityPolicy({ ...base, supabaseUrl: "http://127.0.0.1:54321" }));
    expect(csp["connect-src"]).toBe("'self' http://127.0.0.1:54321");
    expect(csp).not.toHaveProperty("upgrade-insecure-requests");
  });

  it("ignores a malformed Supabase URL", () => {
    const csp = directives(contentSecurityPolicy({ ...base, supabaseUrl: "not a url" }));
    expect(csp["connect-src"]).toBe("'self'");
  });

  it("allows eval and un-nonced inline styles only in development", () => {
    const csp = directives(contentSecurityPolicy({ ...base, isDev: true }));
    expect(csp["script-src"]).toBe("'self' 'nonce-abc' 'unsafe-eval'");
    expect(csp["style-src"]).toBe("'self' 'unsafe-inline'");
  });

  it("upgrades insecure requests only on Vercel deployments, which serve HTTPS", () => {
    expect(directives(contentSecurityPolicy(base))).not.toHaveProperty("upgrade-insecure-requests");
    for (const vercelEnv of ["production", "preview"]) {
      expect(directives(contentSecurityPolicy({ ...base, vercel: "1", vercelEnv }))).toHaveProperty(
        "upgrade-insecure-requests"
      );
    }
  });

  it("stays local over http when vercel env pull sets VERCEL=1 with VERCEL_ENV=development", () => {
    for (const isDev of [true, false]) {
      const csp = contentSecurityPolicy({ ...base, isDev, vercel: "1", vercelEnv: "development" });
      expect(directives(csp)).not.toHaveProperty("upgrade-insecure-requests");
      expect(csp).not.toContain("vercel");
    }
  });

  it("allows the Vercel Toolbar on preview deployments only", () => {
    const preview = directives(
      contentSecurityPolicy({ ...base, vercel: "1", vercelEnv: "preview", supabaseUrl: "https://abc.supabase.co" })
    );
    expect(preview["script-src"]).toBe("'self' 'nonce-abc' https://vercel.live");
    // The toolbar injects its own inline styles.
    expect(preview["style-src"]).toBe("'self' 'unsafe-inline' https://vercel.live");
    expect(preview["connect-src"]).toBe("'self' https://abc.supabase.co https://vercel.live wss://ws-us3.pusher.com");
    expect(preview["frame-src"]).toBe("https://vercel.live");
    expect(preview["img-src"]).toBe("'self' data: blob: https://vercel.live https://vercel.com");
    expect(preview["font-src"]).toBe("'self' https://vercel.live https://assets.vercel.com");
    expect(preview["frame-ancestors"]).toBe("'none'");

    for (const options of [
      { ...base, vercel: "1", vercelEnv: "production" },
      { ...base, vercelEnv: "preview" },
      { ...base, isDev: true },
    ]) {
      expect(contentSecurityPolicy(options)).not.toContain("vercel");
    }
  });
});

describe("API_CONTENT_SECURITY_POLICY", () => {
  it("lets JSON responses load nothing and never be framed", () => {
    expect(directives(API_CONTENT_SECURITY_POLICY)).toEqual({ "default-src": "'none'", "frame-ancestors": "'none'" });
  });
});

describe("securityHeaders", () => {
  it("sets nosniff, frame denial and a referrer policy, leaving the CSP to the proxy", () => {
    const headers = Object.fromEntries(securityHeaders().map((h) => [h.key, h.value]));
    expect(headers).toEqual({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
  });
});

describe("createNonce", () => {
  it("is fresh each time and safe in a header", () => {
    const nonce = createNonce();
    expect(nonce).not.toBe(createNonce());
    expect(nonce).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });
});

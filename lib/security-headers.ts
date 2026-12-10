/**
 * Security headers. The page Content-Security-Policy is set per request by `proxy.ts`, since it carries a fresh
 * nonce: Next.js reads the policy from the request headers and puts the nonce on its own scripts and inline styles
 * (#162). The other headers are static and set on every route from next.config.ts.
 *
 * Everything the browser loads is same-origin: fonts are self-hosted by next/font, place search goes through
 * /api/geocode, and Gemini is called only from the server. The only cross-origin request from the browser is
 * Supabase auth and data. Google sign-in and the Ko-fi link are top-level navigations, which CSP does not restrict.
 */
export interface SecurityHeaderOptions {
  supabaseUrl?: string;
  isDev: boolean;
  /**
   * `process.env.VERCEL`: set on Vercel builds, but also by `vercel env pull` / `vercel dev`
   * locally (with VERCEL_ENV "development"), so it alone does not mean HTTPS.
   */
  vercel?: string;
  /** `process.env.VERCEL_ENV`: "production", "preview" or "development". */
  vercelEnv?: string;
}

export interface ContentSecurityPolicyOptions extends SecurityHeaderOptions {
  /** This request's nonce, from `createNonce()`. */
  nonce: string;
}

// Vercel Toolbar and Comments on preview deployments, from Vercel's docs. Production deliberately
// blocks the toolbar: only previews allow these sources.
// (vercel.com/docs/vercel-toolbar/managing-toolbar#using-a-content-security-policy).
const VERCEL_TOOLBAR: Record<string, string[]> = {
  "script-src": ["https://vercel.live"],
  "style-src": ["https://vercel.live"],
  "img-src": ["https://vercel.live", "https://vercel.com"],
  "font-src": ["https://vercel.live", "https://assets.vercel.com"],
  "connect-src": ["https://vercel.live", "wss://ws-us3.pusher.com"],
  "frame-src": ["https://vercel.live"],
};

/**
 * The policy for pages. Scripts need this request's nonce or must be same-origin files (the Next.js chunks), so an
 * injected inline script never runs. There is no `'strict-dynamic'`, as in Veyra: Phase loads no third-party scripts,
 * and `'strict-dynamic'` would drop the host list the Vercel Toolbar needs on previews (Vercel: the toolbar does not
 * support it). Inline `<style>` needs the nonce too, except on previews, where the toolbar injects its own;
 * `style` attributes are allowed, since React renders some and styles can't run code.
 */
export function contentSecurityPolicy({ nonce, supabaseUrl, isDev, vercel, vercelEnv }: ContentSecurityPolicyOptions) {
  const supabaseOrigin = originOf(supabaseUrl);
  // Vercel production and preview deployments are always served over HTTPS.
  const deployed = Boolean(vercel) && (vercelEnv === "production" || vercelEnv === "preview");
  const preview = deployed && vercelEnv === "preview";
  const toolbar = preview ? VERCEL_TOOLBAR : {};
  const source = (name: string, ...sources: (string | false | undefined)[]) =>
    [name, ...sources.filter(Boolean), ...(toolbar[name] ?? [])].join(" ");
  // `next dev` injects styles without the nonce. A nonce would make browsers ignore 'unsafe-inline'.
  const inlineStyles = isDev || preview ? "'unsafe-inline'" : `'nonce-${nonce}'`;

  const directives = [
    "default-src 'self'",
    // React needs eval in development for its debugging features.
    source("script-src", "'self'", `'nonce-${nonce}'`, isDev && "'unsafe-eval'"),
    source("style-src", "'self'", inlineStyles),
    "style-src-attr 'unsafe-inline'",
    source("img-src", "'self'", "data:", "blob:"),
    source("font-src", "'self'"),
    source("connect-src", "'self'", supabaseOrigin),
    ...(toolbar["frame-src"] ? [source("frame-src")] : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Only where the site is known to be served over HTTPS: on a local or LAN production
    // server over http it would break same-origin assets and a local http Supabase.
    ...(deployed ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}

/** The API returns JSON, never a document: nothing in a response may load or run anything, or be framed. */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";

/** Headers for every route, from next.config.ts. Pages get their Content-Security-Policy from the proxy. */
export function securityHeaders() {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}

/** A fresh, unguessable nonce for one request. */
export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

function originOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}

/**
 * Response headers for every route, set from next.config.ts.
 *
 * The CSP allows inline scripts because Next.js inlines its bootstrap and RSC payload scripts.
 * A nonce-based policy would need a proxy on every request; the app has no user-generated
 * HTML, so 'unsafe-inline' is the accepted trade-off. Everything else is same-origin: fonts are
 * self-hosted by next/font, place search goes through /api/geocode, and the only cross-origin
 * request from the browser is Supabase auth and data. Google sign-in is a top-level navigation,
 * which CSP does not restrict.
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

export function contentSecurityPolicy({ supabaseUrl, isDev, vercel, vercelEnv }: SecurityHeaderOptions): string {
  const supabaseOrigin = originOf(supabaseUrl);
  // Vercel production and preview deployments are always served over HTTPS.
  const deployed = Boolean(vercel) && (vercelEnv === "production" || vercelEnv === "preview");
  const toolbar = deployed && vercelEnv === "preview" ? VERCEL_TOOLBAR : {};
  const source = (name: string, ...sources: (string | false | undefined)[]) =>
    [name, ...sources.filter(Boolean), ...(toolbar[name] ?? [])].join(" ");

  const directives = [
    "default-src 'self'",
    // React needs eval in development for its debugging features.
    source("script-src", "'self'", "'unsafe-inline'", isDev && "'unsafe-eval'"),
    source("style-src", "'self'", "'unsafe-inline'"),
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

export function securityHeaders(options: SecurityHeaderOptions) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}

function originOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}

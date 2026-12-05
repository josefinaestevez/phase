/**
 * Response headers for every route, set from next.config.ts.
 *
 * The CSP allows inline scripts because Next.js inlines its bootstrap and RSC payload scripts.
 * A nonce-based policy would force every page to render dynamically; the app has no user-generated
 * HTML, so 'unsafe-inline' is the accepted trade-off. Everything else is same-origin: fonts are
 * self-hosted by next/font, place search goes through /api/geocode, and the only cross-origin
 * request from the browser is Supabase auth and data. Google sign-in is a top-level navigation,
 * which CSP does not restrict.
 */
export function contentSecurityPolicy({ supabaseUrl, isDev }: { supabaseUrl?: string; isDev: boolean }): string {
  const supabaseOrigin = originOf(supabaseUrl);
  const directives = [
    "default-src 'self'",
    // React needs eval in development for its debugging features.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin}` : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];
  return directives.join("; ");
}

export function securityHeaders(options: { supabaseUrl?: string; isDev: boolean }) {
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

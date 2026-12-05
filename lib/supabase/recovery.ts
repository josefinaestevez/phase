import { createHash } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "./config";
import { authCookieOptions } from "./cookie-options";

export const RECOVERY_PATH = "/auth/recovery";
export const RECOVERY_FORM_HEADER = "X-Phase-Recovery-Form";
const STORAGE_KEY = "phase-recovery-session";
const VERIFIER_KEY = `${STORAGE_KEY}-code-verifier`;
const FORM_LIFETIME = 15 * 60;

function recoveryCookieOptions(url: URL) {
  // Keep the recovery session separate from the site's usual sign-in session.
  return { ...authCookieOptions(url), path: RECOVERY_PATH, httpOnly: true, sameSite: "lax" as const };
}

export function recoveryResponse(status: number) {
  return new NextResponse(null, {
    status,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

export function isSameOrigin(request: NextRequest) {
  return request.headers.get("origin") === recoveryOrigin(request).origin;
}

export function recoveryOrigin(request: NextRequest) {
  // Next's internal URL can use the listener hostname rather than the public host.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  return new URL(`${request.nextUrl.protocol}//${host}`);
}

export function createRecoveryClient(request: NextRequest, response: NextResponse) {
  if (!supabaseConfig) return null;
  return createServerClient(supabaseConfig.url, supabaseConfig.publishableKey, {
    cookieOptions: { ...recoveryCookieOptions(recoveryOrigin(request)), name: STORAGE_KEY },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies) {
        for (const { name, value, options } of cookies) {
          // SSR defaults to persistent cookies. Limit the verifier to the default
          // email link lifetime, and the exchanged session to the form lifetime.
          const lifetime = name === VERIFIER_KEY ? 60 * 60 : FORM_LIFETIME;
          response.cookies.set(name, value, {
            ...options,
            maxAge: value ? lifetime : 0,
          });
        }
      },
    },
  });
}

function isSessionCookie(name: string) {
  return name === STORAGE_KEY || name.startsWith(`${STORAGE_KEY}.`);
}

export function recoveryFormId(cookies: { name: string; value: string }[]) {
  // Bind an open form to the exact recovery session that rendered it. A link
  // opened for another account in a different tab can't retarget the old form.
  const sessionCookies = cookies.filter(({ name, value }) => value && isSessionCookie(name))
    .map(({ name, value }) => `${name}=${value}`).sort();
  return sessionCookies.length
    ? createHash("sha256").update(sessionCookies.join("\n")).digest("hex")
    : undefined;
}

export function clearRecoverySession(request: NextRequest, response: NextResponse) {
  const options = { ...recoveryCookieOptions(recoveryOrigin(request)), maxAge: 0 };
  for (const { name } of [...request.cookies.getAll(), ...response.cookies.getAll()]) {
    if (isSessionCookie(name)) {
      response.cookies.set(name, "", options);
    }
  }
}

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { authCookieOptions } from "@/lib/supabase/cookie-options";
import { authFailurePath, safeRedirectPath } from "@/lib/safe-redirect";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const response = new NextResponse(null, { status: 303 });
  let success = false;

  if (code && supabaseConfig) {
    const supabase = createServerClient(supabaseConfig.url, supabaseConfig.publishableKey, {
      cookieOptions: authCookieOptions(request.nextUrl),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, headers) {
          for (const { name, value, options } of cookies) {
            response.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    });

    try {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      success = !error;
    } catch {
      // The sign-in dialog shows a localized error for failed exchanges.
    }
  }

  // A relative Location keeps the browser on the exact origin that set the PKCE cookie;
  // `next` is only followed when it is a same-origin path. A failure on the way to a private page goes back to
  // the sign-in page, which shows it (authFailurePath); without the Supabase settings that page can't work either.
  const next = safeRedirectPath(request.nextUrl.searchParams.get("next"));
  const failed = supabaseConfig ? authFailurePath(next) : "/?auth_error=1";
  response.headers.set("Location", success ? next : failed);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

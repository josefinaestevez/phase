import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { authCookieOptions } from "@/lib/supabase/cookie-options";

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
      if (error) console.error("CALLBACK_DEBUG_EXCHANGE", error);
      success = !error;
    } catch {
      // The account page shows a localized error for failed exchanges.
    }
  }

  // Keep the browser on the exact origin that set the PKCE cookie.
  response.headers.set("Location", success ? "/account" : "/account?auth_error=1");
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

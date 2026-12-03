import { createBrowserClient } from "@supabase/ssr";
import { supabaseConfig } from "./config";
import { authCookieOptions } from "./cookie-options";

export function createAuthBrowserClient() {
  if (!supabaseConfig) return null;

  return createBrowserClient(supabaseConfig.url, supabaseConfig.publishableKey, {
    // Both Google and email confirmation finish in the server callback.
    auth: { detectSessionInUrl: false },
    cookieOptions: authCookieOptions(window.location),
  });
}

import { cookies, headers } from "next/headers";
import { cache } from "react";
import { acceptedLanguage, isLanguage, LANGUAGE_COOKIE, type Language } from "@/lib/language";
import { LANGUAGE_HEADER } from "@/lib/localized-href";

/**
 * The language to render in. Public pages take it from their address (proxy.ts passes it on in a header);
 * other pages use the saved preference, then the browser's `Accept-Language`, then English.
 */
export const getRequestLanguage = cache(async () => {
  const saved = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  const hasPreference = isLanguage(saved);
  const requestHeaders = await headers();
  const fromAddress = requestHeaders.get(LANGUAGE_HEADER);
  if (isLanguage(fromAddress)) return { language: fromAddress, hasPreference };
  if (hasPreference) return { language: saved, hasPreference };

  const language: Language = acceptedLanguage(requestHeaders.get("accept-language")) ?? "en";
  return { language, hasPreference };
});

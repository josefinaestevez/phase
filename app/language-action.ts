"use server";

import { cookies } from "next/headers";
import { isLanguage, LANGUAGE_COOKIE, LANGUAGE_COOKIE_OPTIONS, type Language } from "@/lib/language";

export async function saveLanguage(language: Language) {
  if (!isLanguage(language)) return;
  (await cookies()).set(LANGUAGE_COOKIE, language, LANGUAGE_COOKIE_OPTIONS);
}

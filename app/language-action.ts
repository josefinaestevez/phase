"use server";

import { cookies } from "next/headers";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "@/lib/language";

export async function saveLanguage(language: Language) {
  if (!isLanguage(language)) return;
  (await cookies()).set(LANGUAGE_COOKIE, language, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

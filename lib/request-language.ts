import { cookies, headers } from "next/headers";
import { cache } from "react";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "./language";

export const getRequestLanguage = cache(async () => {
  const saved = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (isLanguage(saved)) return { language: saved, hasPreference: true };

  const accepted = (await headers()).get("accept-language") ?? "";
  const preferred = accepted
    .split(",")
    .map((entry) => {
      const [tag, weight] = entry.trim().toLowerCase().split(";");
      return {
        language: tag.split("-")[0],
        quality: weight === undefined ? 1 : Number(weight.trim().replace(/^q=/, "")),
      };
    })
    .filter(({ quality }) => quality > 0 && quality <= 1)
    .sort((a, b) => b.quality - a.quality)
    .find(({ language }) => isLanguage(language))?.language;
  const language: Language = isLanguage(preferred) ? preferred : "en";
  return { language, hasPreference: false };
});

import type { Metadata } from "next";
import HomeView from "@/components/HomeView";
import JsonLd from "@/components/JsonLd";
import { languageAlternates } from "@/lib/localized-href";
import { getRequestLanguage } from "@/lib/request-language";
import { siteUrl } from "@/lib/site-url";
import { websiteData } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getRequestLanguage();
  return { alternates: languageAlternates("/", language) };
}

export default async function HomePage() {
  const { language } = await getRequestLanguage();
  return (
    <>
      <JsonLd data={websiteData(language, siteUrl())} />
      <HomeView />
    </>
  );
}

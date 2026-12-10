import type { Metadata } from "next";
import HomeView from "@/components/HomeView";
import JsonLd from "@/components/JsonLd";
import { getRequestLanguage } from "@/lib/request-language";
import { siteUrl } from "@/lib/site-url";
import { websiteData } from "@/lib/structured-data";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const { language } = await getRequestLanguage();
  return (
    <>
      <JsonLd data={websiteData(language, siteUrl())} />
      <HomeView />
    </>
  );
}

import GlossaryView from "@/components/GlossaryView";
import JsonLd from "@/components/JsonLd";
import { glossaryCopy } from "@/lib/glossary-copy";
import { pageMetadata } from "@/lib/page-metadata";
import { getRequestLanguage } from "@/lib/request-language";
import { siteUrl } from "@/lib/site-url";
import { glossaryData } from "@/lib/structured-data";

export const generateMetadata = pageMetadata((language) => glossaryCopy[language].title, false, {
  canonical: "/glossary",
  image: "/glossary/opengraph-image",
});

export default async function GlossaryPage() {
  const { language } = await getRequestLanguage();
  return (
    <>
      <JsonLd data={glossaryData(language, siteUrl())} />
      <GlossaryView />
    </>
  );
}

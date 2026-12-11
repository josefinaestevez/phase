import { connection } from "next/server";
import SynastryView from "@/components/SynastryView";
import { isGeminiConfigured } from "@/lib/gemini";
import { pageMetadata } from "@/lib/page-metadata";
import { synastryCopy } from "@/lib/synastry-copy";

export const generateMetadata = pageMetadata((language) => synastryCopy[language].metaTitle, false, {
  canonical: "/synastry",
});

export default async function SynastryPage() {
  // Render per request so GEMINI_API_KEY is read at runtime, not frozen at build.
  await connection();
  return <SynastryView summaryEnabled={isGeminiConfigured()} />;
}

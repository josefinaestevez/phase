import { connection } from "next/server";
import MyDataView from "@/components/MyDataView";
import { isGeminiConfigured } from "@/lib/gemini";
import { pageMetadata } from "@/lib/page-metadata";
import { profilesCopy } from "@/lib/profiles-copy";

export const generateMetadata = pageMetadata((language) => profilesCopy[language].title, true);

export default async function MyDataPage() {
  // Render per request so GEMINI_API_KEY is read at runtime, not frozen at build.
  await connection();
  return <MyDataView summaryEnabled={isGeminiConfigured()} />;
}

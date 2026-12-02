import { connection } from "next/server";
import TransitsView from "@/components/TransitsView";
import { isGeminiConfigured } from "@/lib/gemini";

export default async function TransitsPage() {
  // Render per request so GEMINI_API_KEY is read at runtime, not frozen at build.
  await connection();
  return <TransitsView summaryEnabled={isGeminiConfigured()} />;
}

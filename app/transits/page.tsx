import { connection } from "next/server";
import TransitsView from "@/components/TransitsView";
import { isGeminiConfigured } from "@/lib/gemini";

export default async function TransitsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  // Render per request so GEMINI_API_KEY is read at runtime, not frozen at build.
  await connection();
  const view = (await searchParams).view === "chart" ? "chart" : "transits";
  // Keyed by view, so switching between "Transits" and "Birth chart" in the nav starts the page over.
  return <TransitsView key={view} view={view} summaryEnabled={isGeminiConfigured()} />;
}

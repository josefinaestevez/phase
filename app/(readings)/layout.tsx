import { connection } from "next/server";
import TransitsView from "@/components/TransitsView";
import { isGeminiConfigured } from "@/lib/gemini";

/**
 * /transits, /chart and /solar-return share one TransitsView, kept mounted by this layout, so moving
 * between the pages keeps the entered details and results without storing them anywhere.
 */
export default async function ReadingsLayout({ children }: { children: React.ReactNode }) {
  // Render per request so GEMINI_API_KEY is read at runtime, not frozen at build.
  await connection();
  return (
    <>
      <TransitsView summaryEnabled={isGeminiConfigured()} />
      {children}
    </>
  );
}

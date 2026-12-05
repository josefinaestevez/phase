import JournalView from "@/components/JournalView";
import { journalCopy } from "@/lib/journal-copy";
import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata((language) => journalCopy[language].readingTitle, true);

export default async function SavedReadingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JournalView readingId={id} />;
}

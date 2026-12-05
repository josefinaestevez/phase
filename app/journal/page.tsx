import JournalView from "@/components/JournalView";
import { journalCopy } from "@/lib/journal-copy";
import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata((language) => journalCopy[language].title, true);

export default function JournalPage() {
  return <JournalView />;
}

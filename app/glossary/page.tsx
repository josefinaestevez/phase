import GlossaryView from "@/components/GlossaryView";
import { glossaryCopy } from "@/lib/glossary-copy";
import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata((language) => glossaryCopy[language].title);

export default function GlossaryPage() {
  return <GlossaryView />;
}

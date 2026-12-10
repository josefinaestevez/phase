import { pageMetadata } from "@/lib/page-metadata";
import { pageCopy } from "@/lib/page-copy";

export const generateMetadata = pageMetadata((language) => pageCopy[language].transits, false, {
  canonical: "/transits",
});

/** Rendered by the (readings) layout's TransitsView, which picks the view from the path. */
export default function TransitsPage() {
  return null;
}

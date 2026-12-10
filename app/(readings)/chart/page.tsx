import { pageMetadata } from "@/lib/page-metadata";
import { pageCopy } from "@/lib/page-copy";

export const generateMetadata = pageMetadata((language) => pageCopy[language].birthChart, false, {
  canonical: "/chart",
});

/** Rendered by the (readings) layout's TransitsView, which picks the view from the path. */
export default function ChartPage() {
  return null;
}

import { pageMetadata } from "@/lib/page-metadata";
import { pageCopy } from "@/lib/page-copy";

export const generateMetadata = pageMetadata((language) => pageCopy[language].solarReturn, false, {
  canonical: "/solar-return",
});

/** Rendered by the (readings) layout's TransitsView, which picks the view from the path. */
export default function SolarReturnPage() {
  return null;
}

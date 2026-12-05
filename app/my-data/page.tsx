import MyDataView from "@/components/MyDataView";
import { pageMetadata } from "@/lib/page-metadata";
import { profilesCopy } from "@/lib/profiles-copy";

export const generateMetadata = pageMetadata((language) => profilesCopy[language].title, true);

export default function MyDataPage() {
  return <MyDataView />;
}

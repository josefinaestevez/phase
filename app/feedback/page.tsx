import FeedbackView from "@/components/FeedbackView";
import { feedbackCopy } from "@/lib/feedback-copy";
import { pageMetadata } from "@/lib/page-metadata";

export const generateMetadata = pageMetadata((language) => feedbackCopy[language].title, true);

export default function FeedbackPage() {
  return <FeedbackView />;
}

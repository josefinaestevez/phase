"use client";

import { Button } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";

/** The ways out of a failed calculation. Without `onRetry`, only changing the details can help. */
export default function ErrorActions({
  onRetry,
  onChangeDetails,
}: {
  onRetry?: () => void;
  onChangeDetails: () => void;
}) {
  const { language, t } = useLanguage();
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {onRetry && (
        <Button variant="ghost" shape="pill" onClick={onRetry}>
          {t.chart.retry}
        </Button>
      )}
      <Button variant="ghost" shape="pill" onClick={onChangeDetails}>
        {profilesCopy[language].changeDetails}
      </Button>
    </div>
  );
}

"use client";

import { Button } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Saved data that didn't load, with a way to ask again. The button goes away while it loads, so
 * `onRetry` also moves focus somewhere that stays.
 */
export default function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-sm text-arcana-danger">
        {message}
      </p>
      <Button type="button" variant="ghost" size="sm" shape="pill" className="min-h-11" onClick={onRetry}>
        {t.chart.retry}
      </Button>
    </div>
  );
}

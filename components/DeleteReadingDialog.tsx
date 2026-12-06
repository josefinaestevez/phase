"use client";

import { Button, Dialog } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { journalCopy } from "@/lib/journal-copy";

/**
 * Asks before deleting a saved reading, from the journal list or the reading's own page. It stays
 * open while the delete runs; the parent closes it when the delete ends.
 */
export default function DeleteReadingDialog({
  reading,
  deleting,
  onConfirm,
  onCancel,
}: {
  /** The reading's date (and person), as the journal shows it. */
  reading: string;
  deleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];

  return (
    <Dialog
      open
      // Escape cancels, except while deleting: the delete can't be called back by then.
      onOpenChange={(open) => {
        if (!open && !deleting) onCancel();
      }}
      showCloseButton={false}
      title={copy.confirmDeleteTitle}
      description={copy.confirmDeleteBody(reading)}
      className="max-w-sm"
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          shape="pill"
          className="min-h-11"
          disabled={deleting}
          onClick={onCancel}
        >
          {copy.deleteCancel}
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          shape="pill"
          className="min-h-11"
          isLoading={deleting}
          onClick={onConfirm}
        >
          {copy.delete}
        </Button>
      </div>
    </Dialog>
  );
}

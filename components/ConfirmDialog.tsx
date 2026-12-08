"use client";

import { Button, Dialog } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";

/**
 * Asks before deleting something. It stays open while the delete runs; the parent closes it when
 * the delete ends.
 */
export default function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { language } = useLanguage();

  return (
    <Dialog
      open
      // Escape cancels, except while deleting: the delete can't be called back by then.
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
      showCloseButton={false}
      title={title}
      description={body}
      // Names saved without spaces still wrap.
      className="max-w-sm wrap-anywhere"
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          shape="pill"
          className="min-h-11"
          disabled={busy}
          onClick={onCancel}
        >
          {profilesCopy[language].cancel}
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          shape="pill"
          className="min-h-11"
          isLoading={busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

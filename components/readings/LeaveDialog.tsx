"use client";

import { useRef, useState } from "react";
import { Button, Dialog, TextField } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { journalCopy } from "@/lib/journal-copy";
import { profileLabel, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import type { DetailsSaveStatus } from "@/lib/readings/save";
import { leaveAsksName, leaveError, leaveSaveAction, leaveSaveChoice, type ReadingsView } from "@/lib/readings/unsaved";

/** Asks whether to save what's on screen (today's transits, a solar return, or the chart's birth details) first. */
export default function LeaveDialog({
  kind,
  journalFull,
  saveDisabled,
  details,
  saveOnly,
  onSave,
  onClose,
}: {
  kind: ReadingsView;
  /** Opened by a Save button, not by leaving: asks only whether to save, with no Don't save. */
  saveOnly?: boolean;
  journalFull: boolean;
  saveDisabled: boolean;
  details: {
    submitted: Profile | null;
    canBeMe: boolean;
    defaultIsMe: boolean;
    defaultName?: string;
    status?: DetailsSaveStatus;
  };
  onSave: (choice?: { isSelf: boolean; name: string }) => Promise<boolean>;
  onClose: (ok: boolean) => void;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const people = profilesCopy[language];
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Answers once: a save finishing after the reader pressed Escape or Cancel doesn't answer again.
  const answered = useRef(false);
  const close = (ok: boolean) => {
    if (answered.current) return;
    answered.current = true;
    onClose(ok);
  };
  const [isMe, setIsMe] = useState(details.canBeMe && details.defaultIsMe);
  const [name, setName] = useState(details.defaultName ?? "");
  // A selected saved person whose details changed is updated, so it needs no name.
  const asksName = leaveAsksName(kind, details.submitted);
  const errorKey = leaveError(kind, details.status, failed, journalFull);
  const error =
    errorKey &&
    {
      leaveChartFailed: copy.leaveChartFailed,
      duplicate: people.duplicateName,
      selfExists: people.selfExists,
      full: people.peopleFull,
      saveFailed: copy.saveFailed,
      journalFull: copy.journalFull,
    }[errorKey];
  const saveLabel = {
    saveReading: kind === "solar-return" ? copy.solarReturn.save : copy.save,
    saveDetails: people.saveDetails,
    updateMine: people.updateMine,
    updatePerson: details.submitted && people.update(profileLabel(details.submitted, language)),
  }[leaveSaveAction(kind, details.submitted)];

  async function save() {
    setSaving(true);
    setFailed(false);
    const choice = leaveSaveChoice(kind, details.submitted, { isMe, canBeMe: details.canBeMe, name });
    const ok = await onSave(choice);
    setSaving(false);
    if (ok) close(true);
    else setFailed(true);
  }

  return (
    <Dialog
      open
      // Escape cancels; there's no close button or backdrop click, so typed input isn't lost by accident.
      onOpenChange={(open) => {
        if (!open) close(false);
      }}
      showCloseButton={false}
      closeOnBackdropClick={false}
      title={
        kind === "chart"
          ? saveOnly
            ? copy.saveChartTitle
            : copy.leaveChartTitle
          : kind === "solar-return"
            ? copy.solarReturn.leaveTitle
            : copy.leaveTitle
      }
      description={
        kind === "chart"
          ? saveOnly
            ? copy.saveChartBody
            : copy.leaveChartBody
          : kind === "solar-return"
            ? copy.solarReturn.leaveBody
            : copy.leaveBody
      }
      className="max-w-sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {asksName && (
          <div className="mb-5 space-y-3">
            {details.canBeMe && (
              <label className="flex min-h-11 items-center gap-2 text-sm text-arcana-parchment">
                <input
                  type="checkbox"
                  checked={isMe}
                  onChange={(event) => setIsMe(event.target.checked)}
                  className="h-4 w-4 accent-arcana-accent"
                />
                {people.isMe}
              </label>
            )}
            <TextField
              label={people.name}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={80}
              pattern=".*\S.*"
              autoComplete="off"
            />
          </div>
        )}
        {(failed || kind === "chart") && error && (
          <p role="alert" className="mb-4 text-sm text-arcana-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            shape="pill"
            className="min-h-11"
            onClick={() => close(false)}
          >
            {copy.leaveCancel}
          </Button>
          {!saveOnly && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              shape="pill"
              className="min-h-11"
              onClick={() => close(true)}
            >
              {copy.leaveDiscard}
            </Button>
          )}
          <Button type="submit" size="sm" shape="pill" className="min-h-11" disabled={saveDisabled} isLoading={saving}>
            {saveLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

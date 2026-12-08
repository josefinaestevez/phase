"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import ConfirmDialog from "@/components/ConfirmDialog";
import EditPersonDialog from "@/components/EditPersonDialog";
import { useLanguage } from "@/components/LanguageProvider";
import LoadFailed from "@/components/LoadFailed";
import SiteHeader from "@/components/SiteHeader";
import { profileLabel } from "@/components/ProfileFields";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { journalCopy } from "@/lib/journal-copy";
import type { Profile } from "@/lib/profiles";
import { geminiNote, profilesCopy } from "@/lib/profiles-copy";
import { supabaseConfig } from "@/lib/supabase/config";
import { deleteMyData, deleteProfile } from "@/lib/supabase/profiles";

/** `summaryEnabled` is decided on the server (GEMINI_API_KEY), as on the readings pages. */
export default function MyDataView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const { language } = useLanguage();
  const data = profilesCopy[language];
  const journal = journalCopy[language];
  const user = useAuthUser();

  return (
    <div className="flex-1">
      <SiteHeader active={null} />
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-12">
        <h1 className="font-serif text-3xl text-arcana-parchment">{data.title}</h1>
        {!supabaseConfig && <p className="text-arcana-mist">{journal.unavailable}</p>}
        {user === undefined && (
          <p role="status" className="text-arcana-mist">
            {data.loading}
          </p>
        )}
        {supabaseConfig && user === null && <p className="text-arcana-mist">{data.signIn}</p>}
        {user && <AccountData key={user.id} owner={user.id} summaryEnabled={summaryEnabled} />}
      </main>
    </div>
  );
}

function AccountData({ owner, summaryEnabled }: { owner: string; summaryEnabled: boolean }) {
  const { language, locale } = useLanguage();
  const copy = profilesCopy[language];
  const gemini = geminiNote(language, summaryEnabled);
  const { profiles, reload } = useProfiles(owner);
  const [busy, setBusy] = useState<string>();
  // "failed:<key>" says which action failed, and "saved:<id>" who was edited, so the message shows next to it.
  const [message, setMessage] = useState<`failed:${string}` | `saved:${string}` | "editGone" | "deletedAll">();
  // The name an edit was saved under, for its message (the list shows it once reloaded).
  const [savedName, setSavedName] = useState("");
  const [editing, setEditing] = useState<string>();
  const editingProfile = Array.isArray(profiles) ? profiles.find((p) => p.id === editing) : undefined;

  // What the dialog is asking about: a saved person, or everything.
  const [confirming, setConfirming] = useState<Profile | "all">();
  const peopleHeading = useRef<HTMLHeadingElement>(null);
  const [focusPeople, setFocusPeople] = useState(0);

  useEffect(() => {
    if (focusPeople) peopleHeading.current?.focus();
  }, [focusPeople]);

  function ask(target: Profile | "all") {
    if (busy) return;
    setMessage(undefined);
    setConfirming(target);
  }

  async function confirmDelete(target: Profile | "all") {
    if (busy) return;
    const key = target === "all" ? "all" : target.id;
    setBusy(key);
    const ok = target === "all" ? await deleteMyData() : await deleteProfile(owner, target.id);
    setMessage(ok ? (target === "all" ? "deletedAll" : undefined) : `failed:${key}`);
    setBusy(undefined);
    setConfirming(undefined);
    // A deleted person's row, with the button that asked, is about to go. Otherwise closing the
    // dialog returns focus to the button.
    if (ok && target !== "all") setFocusPeople((n) => n + 1);
    reload();
  }

  return (
    <>
      <section className="space-y-3 text-arcana-mist">
        <p>{copy.intro}</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {copy.stored.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {gemini && <p className="text-sm">{gemini}</p>}
      </section>

      <section className="space-y-3">
        <h2
          ref={peopleHeading}
          tabIndex={-1}
          className="font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted focus:outline-none"
        >
          {copy.people}
        </h2>
        {profiles === "loading" && (
          <p role="status" className="text-arcana-mist">
            {copy.loading}
          </p>
        )}
        {message === "editGone" && (
          <p role="alert" className="text-sm text-arcana-danger">
            {copy.editGone}
          </p>
        )}
        {profiles === "error" && (
          <LoadFailed
            message={copy.loadFailed}
            onRetry={() => {
              peopleHeading.current?.focus();
              reload();
            }}
          />
        )}
        {Array.isArray(profiles) && profiles.length === 0 && <p className="text-arcana-mist">{copy.noPeople}</p>}
        {Array.isArray(profiles) && profiles.length > 0 && (
          <ul className="space-y-3">
            {profiles.map((profile) => {
              const name = profileLabel(profile, language);
              const born = new Date(`${profile.birth_date}T00:00:00`).toLocaleDateString(locale, { dateStyle: "long" });
              return (
                <li key={profile.id}>
                  <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-4">
                    <div className="min-w-0 flex-1 wrap-anywhere">
                      <p className="text-arcana-parchment">{name}</p>
                      {message === `failed:${profile.id}` && (
                        <p role="alert" className="text-xs text-arcana-danger">
                          {copy.deleteFailed}
                        </p>
                      )}
                      <p className="text-xs text-arcana-mist">
                        {copy.born}: {born}
                        {profile.birth_time && ` · ${profile.birth_time.slice(0, 5)}`} · {profile.birth_place}
                      </p>
                      {message === `saved:${profile.id}` && (
                        <p role="status" className="text-xs text-arcana-accent">
                          {profile.is_self ? copy.mineSavedNow : copy.editSaved(savedName)}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {/* One way to change a person: name and birth details together. */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-11"
                        aria-label={profile.is_self ? copy.editMine : copy.editPerson(name)}
                        aria-haspopup="dialog"
                        // Not while a delete runs: the person may be about to go.
                        disabled={Boolean(busy)}
                        onClick={() => {
                          setMessage(undefined);
                          setEditing(profile.id);
                        }}
                      >
                        {copy.edit}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-11"
                        aria-label={copy.deletePerson(name)}
                        isLoading={busy === profile.id}
                        onClick={() => ask(profile)}
                      >
                        ✕
                      </Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
        {editingProfile && (
          <EditPersonDialog
            key={editingProfile.id}
            profile={editingProfile}
            owner={owner}
            onSaved={(saved) => {
              setEditing(undefined);
              setSavedName(saved);
              setMessage(`saved:${editingProfile.id}`);
              reload();
            }}
            onGone={() => {
              setEditing(undefined);
              setMessage("editGone");
              reload();
            }}
            onClose={() => setEditing(undefined)}
          />
        )}
      </section>

      <section className="space-y-2 border-t border-arcana-accent/15 pt-6">
        <Button variant="ghost" isLoading={busy === "all"} onClick={() => ask("all")}>
          {copy.deleteAll}
        </Button>
        <p className="text-xs text-arcana-mist">{copy.deleteAllHelp}</p>
        {message === "deletedAll" && (
          <p role="status" className="text-sm text-arcana-mist">
            {copy.deletedAll}
          </p>
        )}
        {message === "failed:all" && (
          <p role="alert" className="text-sm text-arcana-danger">
            {copy.deleteFailed}
          </p>
        )}
      </section>
      {confirming && (
        <ConfirmDialog
          title={
            confirming === "all"
              ? copy.confirmDeleteAllTitle
              : copy.confirmDeletePersonTitle(profileLabel(confirming, language))
          }
          body={
            confirming === "all" ? copy.confirmDeleteAll : copy.confirmDeletePerson(profileLabel(confirming, language))
          }
          confirmLabel={confirming === "all" ? copy.deleteAll : copy.confirmDelete}
          busy={Boolean(busy)}
          onConfirm={() => void confirmDelete(confirming)}
          onCancel={() => setConfirming(undefined)}
        />
      )}
    </>
  );
}

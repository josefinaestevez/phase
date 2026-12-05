"use client";

import { useState, type FormEvent } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import SiteHeader from "@/components/SiteHeader";
import { profileLabel } from "@/components/ProfileFields";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { journalCopy } from "@/lib/journal-copy";
import { PROFILES_TABLE, type Profile } from "@/lib/profiles";
import { SHOW_CHART_SUMMARY, SHOW_DAY_SUMMARY } from "@/lib/features";
import { geminiNote, profilesCopy } from "@/lib/profiles-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { supabaseConfig } from "@/lib/supabase/config";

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
        {user === undefined && <p role="status" className="text-arcana-mist">{data.loading}</p>}
        {supabaseConfig && user === null && (
          <p className="text-arcana-mist">{data.signIn}</p>
        )}
        {user && <AccountData key={user.id} owner={user.id} summaryEnabled={summaryEnabled} />}
      </main>
    </div>
  );
}

function AccountData({ owner, summaryEnabled }: { owner: string; summaryEnabled: boolean }) {
  const { language, locale } = useLanguage();
  const copy = profilesCopy[language];
  const gemini = geminiNote(language, { day: SHOW_DAY_SUMMARY, chart: SHOW_CHART_SUMMARY }, summaryEnabled);
  const { profiles, reload } = useProfiles(owner);
  const [busy, setBusy] = useState<string>();
  // "failed:<key>" says which action failed, so the message shows next to it.
  const [message, setMessage] = useState<`failed:${string}` | "deletedAll">();
  const [renaming, setRenaming] = useState<string>();

  async function run(key: string, confirmText: string, action: () => PromiseLike<{ error: unknown }>, done?: "deletedAll") {
    if (busy || !window.confirm(confirmText)) return;
    setBusy(key);
    setMessage(undefined);
    try {
      const { error } = await action();
      if (error) throw error;
      setMessage(done);
    } catch {
      setMessage(`failed:${key}`);
    } finally {
      setBusy(undefined);
      reload();
    }
  }

  function deletePerson(profile: Profile) {
    const client = createAuthBrowserClient();
    if (!client) return;
    const name = profileLabel(profile, language);
    void run(profile.id, copy.confirmDeletePerson(name),
      () => client.from(PROFILES_TABLE).delete().eq("id", profile.id).eq("user_id", owner));
  }

  function deleteAll() {
    const client = createAuthBrowserClient();
    if (!client) return;
    void run("all", copy.confirmDeleteAll, () => client.rpc("phase_delete_my_data"), "deletedAll");
  }

  return (
    <>
      <section className="space-y-3 text-arcana-mist">
        <p>{copy.intro}</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {copy.stored.map((line) => <li key={line}>{line}</li>)}
        </ul>
        {gemini && <p className="text-sm">{gemini}</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/80">{copy.people}</h2>
        {profiles === "loading" && <p role="status" className="text-arcana-mist">{copy.loading}</p>}
        {profiles === "error" && <p role="alert" className="text-red-300">{copy.loadFailed}</p>}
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
                      {renaming === profile.id ? (
                        <RenameForm
                          profile={profile}
                          owner={owner}
                          label={name}
                          onDone={() => {
                            setRenaming(undefined);
                            reload();
                          }}
                          onCancel={() => setRenaming(undefined)}
                        />
                      ) : (
                        <p className="text-arcana-parchment">{name}</p>
                      )}
                      {message === `failed:${profile.id}` && <p role="alert" className="text-xs text-red-300">{copy.deleteFailed}</p>}
                      <p className="text-xs text-arcana-mist">
                        {copy.born}: {born}{profile.birth_time && ` · ${profile.birth_time.slice(0, 5)}`} · {profile.birth_place}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {renaming !== profile.id && (
                        <Button variant="ghost" size="sm" className="min-h-11" onClick={() => setRenaming(profile.id)}>
                          {copy.rename}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-11"
                        aria-label={copy.deletePerson(name)}
                        isLoading={busy === profile.id}
                        onClick={() => deletePerson(profile)}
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
      </section>

      <section className="space-y-2 border-t border-arcana-accent/15 pt-6">
        <Button variant="ghost" isLoading={busy === "all"} onClick={deleteAll}>{copy.deleteAll}</Button>
        <p className="text-xs text-arcana-mist">{copy.deleteAllHelp}</p>
        {message === "deletedAll" && <p role="status" className="text-sm text-arcana-mist">{copy.deletedAll}</p>}
        {message === "failed:all" && <p role="alert" className="text-sm text-red-300">{copy.deleteFailed}</p>}
      </section>
    </>
  );
}

/** Inline rename of a saved person. Names are free text; only the birth details drive results. */
function RenameForm({ profile, owner, label, onDone, onCancel }: {
  profile: Profile;
  owner: string;
  label: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  const [state, setState] = useState<"saving" | "failed" | "taken">();
  // Own details saved before names were editable are called "Me": start empty rather than "Me".
  const isLegacyMe = profile.is_self && profileLabel(profile, language) === copy.me;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = createAuthBrowserClient();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim().slice(0, 80);
    if (!client || !name || state === "saving") return;
    setState("saving");
    try {
      const { error } = await client.from(PROFILES_TABLE)
        .update({ name, updated_at: new Date().toISOString() })
        .eq("id", profile.id).eq("user_id", owner);
      // 23505: another saved person already has this name.
      if (error) return setState(error.code === "23505" ? "taken" : "failed");
      onDone();
    } catch {
      setState("failed");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="name"
          aria-label={copy.renameLabel(label)}
          defaultValue={isLegacyMe ? "" : profile.name}
          placeholder={profile.is_self ? copy.yourNamePlaceholder : copy.namePlaceholder}
          required
          maxLength={80}
          pattern=".*\S.*"
          title={copy.nameRequired}
          autoFocus
          autoComplete="off"
          className="min-h-11 min-w-0 grow basis-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-3 text-arcana-parchment placeholder-arcana-mist/30 focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30 sm:basis-32"
        />
        <Button type="submit" size="sm" className="min-h-11" isLoading={state === "saving"}>{copy.saveName}</Button>
        <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={onCancel}>{copy.cancel}</Button>
      </div>
      {state === "taken" && <p role="alert" className="text-xs text-red-300">{copy.nameTaken}</p>}
      {state === "failed" && <p role="alert" className="text-xs text-red-300">{copy.renameFailed}</p>}
    </form>
  );
}

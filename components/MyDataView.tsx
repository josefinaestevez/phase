"use client";

import { useState } from "react";
import { Button, Card, Header, buttonVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { profileLabel } from "@/components/ProfileFields";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { journalCopy } from "@/lib/journal-copy";
import { PROFILES_TABLE, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { supabaseConfig } from "@/lib/supabase/config";

export default function MyDataView() {
  const { copy, language } = useLanguage();
  const data = profilesCopy[language];
  const journal = journalCopy[language];
  const user = useAuthUser();

  return (
    <div className="flex-1">
      <Header
        brand="Phase"
        brandLabel={copy.home}
        linkComponent={Link}
        navLabel={copy.mainNav}
        items={[
          { href: "/transits", label: copy.transits },
          { href: "/journal", label: journal.title },
          { href: "/my-data", label: data.title, active: true },
        ]}
      />
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-12">
        <h1 className="font-serif text-3xl text-arcana-parchment">{data.title}</h1>
        {!supabaseConfig && <p className="text-arcana-mist">{journal.unavailable}</p>}
        {user === undefined && <p role="status" className="text-arcana-mist">{data.loading}</p>}
        {supabaseConfig && user === null && (
          <div className="space-y-4 text-arcana-mist">
            <p>{journal.signIn}</p>
            <Link href="/" className={buttonVariants({ variant: "ghost", shape: "pill" })}>{copy.home}</Link>
          </div>
        )}
        {user && <AccountData key={user.id} owner={user.id} />}
      </main>
    </div>
  );
}

function AccountData({ owner }: { owner: string }) {
  const { language, locale } = useLanguage();
  const copy = profilesCopy[language];
  const { profiles, reload } = useProfiles(owner);
  const [busy, setBusy] = useState<string>();
  const [message, setMessage] = useState<"failed" | "deletedAll">();

  async function run(key: string, confirmText: string, action: () => PromiseLike<{ error: unknown }>, done?: "deletedAll") {
    if (busy || !window.confirm(confirmText)) return;
    setBusy(key);
    setMessage(undefined);
    try {
      const { error } = await action();
      if (error) throw error;
      setMessage(done);
    } catch {
      setMessage("failed");
    } finally {
      setBusy(undefined);
      reload();
    }
  }

  function deletePerson(profile: Profile) {
    const client = createAuthBrowserClient();
    if (!client) return;
    const name = profileLabel(profile, copy.me);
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
        <p className="text-sm">{copy.gemini}</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/80">{copy.people}</h2>
        {profiles === "loading" && <p role="status" className="text-arcana-mist">{copy.loading}</p>}
        {profiles === "error" && <p role="alert" className="text-red-300">{copy.loadFailed}</p>}
        {Array.isArray(profiles) && profiles.length === 0 && <p className="text-arcana-mist">{copy.noPeople}</p>}
        {Array.isArray(profiles) && profiles.length > 0 && (
          <ul className="space-y-3">
            {profiles.map((profile) => {
              const name = profileLabel(profile, copy.me);
              const born = new Date(`${profile.birth_date}T00:00:00`).toLocaleDateString(locale, { dateStyle: "long" });
              return (
                <li key={profile.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-4">
                    <div>
                      <p className="text-arcana-parchment">{name}</p>
                      <p className="text-xs text-arcana-mist">
                        {copy.born}: {born}{profile.birth_time && ` · ${profile.birth_time.slice(0, 5)}`} · {profile.birth_place}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/transits?profile=${profile.id}`}
                        className={buttonVariants({ variant: "ghost", size: "sm", className: "min-h-11" })}
                      >
                        {copy.use}
                      </Link>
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
        {message === "failed" && <p role="alert" className="text-sm text-red-300">{copy.deleteFailed}</p>}
      </section>
    </>
  );
}

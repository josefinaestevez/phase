import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { test as base } from "../fixtures/providers";
import { localSupabase } from "./local-supabase";
import { AccountMenu } from "../pages/account";
import { LANGUAGE_COOKIE } from "../../lib/language";

/** Birth details matching the stubbed "Paris" place search, as the form submits and stores them. */
export const PARIS = { birth_place: "Paris, Île-de-France, France", lat: 48.8566, lon: 2.3522 } as const;

export type Account = { id: string; email: string; password: string };

export type ProfileRow = {
  id: string;
  name: string;
  is_self: boolean;
  birth_date: string;
  birth_time: string | null;
  birth_place: string;
  lat: number;
  lon: number;
};

export type ReadingRow = { id: string; profile_id: string | null; calculated_for: string };

/** Reads and seeds the test accounts' rows with the service role, which bypasses row-level security. */
export class Database {
  constructor(
    private readonly admin: SupabaseClient,
    private readonly owner: string
  ) {}

  async profiles(owner = this.owner): Promise<ProfileRow[]> {
    const { data, error } = await this.admin
      .from("phase_profiles")
      .select("id, name, is_self, birth_date, birth_time, birth_place, lat, lon")
      .eq("user_id", owner)
      .order("name");
    if (error) throw error;
    return data;
  }

  async readings(owner = this.owner): Promise<ReadingRow[]> {
    const { data, error } = await this.admin
      .from("phase_saved_readings")
      .select("id, profile_id, calculated_for")
      .eq("user_id", owner)
      .order("calculated_for");
    if (error) throw error;
    return data;
  }

  /** A reading's stored snapshot, as saved. */
  async readingSnapshot(id: string): Promise<Record<string, unknown>> {
    const { data, error } = await this.admin.from("phase_saved_readings").select("reading").eq("id", id).single();
    if (error) throw error;
    return data.reading as Record<string, unknown>;
  }

  /** The birth chart summary kept on a saved person, if any. */
  async chartSummary(profileId: string): Promise<unknown> {
    const { data, error } = await this.admin
      .from("phase_profiles")
      .select("chart_summary")
      .eq("id", profileId)
      .single();
    if (error) throw error;
    return data.chart_summary;
  }

  /** Where a saved person's solar return was last cast; null for the birthplace. */
  async solarReturnPlace(profileId: string): Promise<unknown> {
    const { data, error } = await this.admin
      .from("phase_profiles")
      .select("solar_return_place")
      .eq("id", profileId)
      .single();
    if (error) throw error;
    return data.solar_return_place;
  }

  /** As if another tab or device had edited their birth time. */
  async changeBirthTime(profileId: string, time: string): Promise<void> {
    const { error } = await this.admin.from("phase_profiles").update({ birth_time: time }).eq("id", profileId);
    if (error) throw error;
  }

  /** As if the reading had been saved before its person was. */
  async unlinkReading(id: string): Promise<void> {
    const { error } = await this.admin.from("phase_saved_readings").update({ profile_id: null }).eq("id", id);
    if (error) throw error;
  }

  /** The summary saved with a reading, if any. */
  async readingSummary(id: string): Promise<unknown> {
    const { data, error } = await this.admin.from("phase_saved_readings").select("reading").eq("id", id).single();
    if (error) throw error;
    return (data.reading as { summary?: unknown }).summary;
  }

  /** The "Explain this" paragraphs saved with a reading, if any. */
  async readingExplanations(id: string): Promise<unknown> {
    const { data, error } = await this.admin.from("phase_saved_readings").select("reading").eq("id", id).single();
    if (error) throw error;
    return (data.reading as { explanations?: unknown }).explanations;
  }

  /** Saves a person as the app would, in Paris at 14:30 unless given otherwise. */
  async addProfile(
    profile: { name: string; is_self?: boolean; birth_date: string; birth_time?: string | null },
    owner = this.owner
  ) {
    const { data, error } = await this.admin
      .from("phase_profiles")
      .insert({ birth_time: "14:30", is_self: false, ...PARIS, ...profile, user_id: owner })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  }

  /** A journal row; the tests that use it only look at the row, never render its reading. */
  async addReading(profileId: string | null, owner = this.owner) {
    const { data, error } = await this.admin
      .from("phase_saved_readings")
      .insert({
        id: crypto.randomUUID(),
        user_id: owner,
        profile_id: profileId,
        calculated_for: new Date().toISOString(),
        reading: {},
      })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  }

  async clear(owner: string) {
    for (const table of ["phase_saved_readings", "phase_profiles"]) {
      const { error } = await this.admin.from(table).delete().eq("user_id", owner);
      if (error) throw error;
    }
  }
}

/**
 * The first link in the newest email Supabase Auth sent to `to` whose subject matches, read from the local mail
 * catcher (Mailpit's API). Waits for `count` matching emails, so a test can wait for one sent again.
 */
export async function linkInEmailTo(to: string, subject: RegExp, { count = 1 } = {}): Promise<string> {
  const { mailUrl } = localSupabase();
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await fetch(`${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
        if (!response.ok) return undefined;
        const { messages } = (await response.json()) as { messages: { ID: string; Subject: string }[] };
        // Newest first.
        const matching = messages.filter((message) => subject.test(message.Subject));
        id = matching.length >= count ? matching[0].ID : undefined;
        return id;
      },
      { message: `email to ${to}`, timeout: 15_000 }
    )
    .toBeTruthy();
  const message = (await (await fetch(`${mailUrl}/api/v1/message/${id}`)).json()) as { HTML: string };
  const href = message.HTML.match(/href="([^"]+)"/)?.[1];
  expect(href, "link in the email").toBeTruthy();
  return href!.replaceAll("&amp;", "&");
}

/** The local account with this email, if any (read with the service role). */
export async function userByEmail(admin: SupabaseClient, email: string) {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((user) => user.email === email) ?? null;
}

async function ensureAccount(admin: SupabaseClient, email: string): Promise<Account> {
  const password = `phase-e2e-${crypto.randomUUID()}`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) return { id: created.data.user.id, email, password };
  if (created.error?.code !== "email_exists") throw created.error ?? new Error(`Couldn't create ${email}`);

  // Left over from an interrupted run against the same local stack: reuse it with a new password.
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const existing = data.users.find((user) => user.email === email);
  if (!existing) throw created.error;
  const updated = await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
  if (updated.error) throw updated.error;
  return { id: existing.id, email, password };
}

async function deleteAccount(admin: SupabaseClient, account: Account) {
  // Saved people and readings go with it (on delete cascade).
  const { error } = await admin.auth.admin.deleteUser(account.id);
  if (error) throw error;
}

export const test = base.extend<{ db: Database }, { admin: SupabaseClient; account: Account; otherAccount: Account }>({
  admin: [
    async ({}, use) => {
      const { url, serviceRoleKey } = localSupabase();
      await use(createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }));
    },
    { scope: "worker" },
  ],
  // One account per worker signs in; the other only owns rows that must survive its actions.
  // Both are deleted (with their rows) afterwards, leaving the local database as the pgTAP tests
  // (`npm run test:db`) expect it.
  account: [
    async ({ admin }, use, workerInfo) => {
      const account = await ensureAccount(admin, `e2e-${workerInfo.workerIndex}@phase.test`);
      await use(account);
      await deleteAccount(admin, account);
    },
    { scope: "worker" },
  ],
  otherAccount: [
    async ({ admin }, use, workerInfo) => {
      const account = await ensureAccount(admin, `e2e-other-${workerInfo.workerIndex}@phase.test`);
      await use(account);
      await deleteAccount(admin, account);
    },
    { scope: "worker" },
  ],
  // Every test starts with no saved people or readings for either account.
  db: [
    async ({ admin, account, otherAccount }, use) => {
      const db = new Database(admin, account.id);
      await db.clear(account.id);
      await db.clear(otherAccount.id);
      await use(db);
    },
    { auto: true },
  ],
});

/**
 * Asserts that `read` keeps returning `expected` for a while, so a save still in flight when the
 * screen settles (e.g. one started by the submit) can't slip past a "nothing was written" check.
 */
export async function expectUnchanged<T>(
  read: () => Promise<T>,
  expected: T,
  { for: duration = 1500, every = 250 } = {}
) {
  const end = Date.now() + duration;
  do {
    expect((await read()) as unknown).toEqual(expected);
    await new Promise((resolve) => setTimeout(resolve, every));
  } while (Date.now() < end);
  expect((await read()) as unknown).toEqual(expected);
}

/**
 * Signs in for a test run in another language: the labels AccountMenu knows are English, so it
 * signs in with an English cookie and then removes it, leaving the browser's locale to decide.
 */
export async function signInFirst(page: Page, account: Account) {
  await page.context().addCookies([{ name: LANGUAGE_COOKIE, value: "en", url: test.info().project.use.baseURL! }]);
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
  await page.context().clearCookies({ name: LANGUAGE_COOKIE });
}

export { expect };

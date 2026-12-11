import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The local stack's URL and its well-known development keys, from `supabase status`. */
export type LocalSupabase = {
  url: string;
  publishableKey: string;
  serviceRoleKey: string;
  /** The local mail catcher (Mailpit), where Auth's emails end up. */
  mailUrl: string;
};

// Set by the Playwright runner for its workers. A value set from outside must pass the same checks.
const ENV = "PHASE_E2E_LOCAL_SUPABASE";
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** The API port Phase's own local stack listens on, from supabase/config.jsonc. */
function phaseApiPort(): string {
  const config = readFileSync(join(process.cwd(), "supabase", "config.jsonc"), "utf8");
  const port = /"api"\s*:\s*\{[^}]*"port"\s*:\s*(\d+)/.exec(config)?.[1];
  if (!port) throw new Error("supabase/config.jsonc sets no api.port.");
  return port;
}

function readStatus(): LocalSupabase {
  let status: Record<string, string>;
  try {
    status = JSON.parse(
      execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    );
  } catch (error) {
    throw new Error(
      "The signed-in tests need the local Supabase stack. Start it with `npm run supabase:start` (Docker and the Supabase CLI required).",
      { cause: error }
    );
  }
  return {
    url: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
    // Older CLIs call it INBUCKET_URL; both point at the same server.
    mailUrl: status.MAILPIT_URL || status.INBUCKET_URL,
  };
}

/**
 * Phase's running local Supabase (`npm run supabase:start`). Read with `supabase status` once in
 * the runner and handed to the workers through the environment. Only a loopback URL on the API port
 * in supabase/config.jsonc is accepted, so the tests can never touch the hosted project or another
 * local stack (e.g. Veyra's on the default port).
 */
export function localSupabase(): LocalSupabase {
  const passed = process.env[ENV];
  const config: LocalSupabase = passed ? JSON.parse(passed) : readStatus();

  let url: URL | undefined;
  try {
    url = new URL(config.url);
  } catch {
    // Reported below.
  }
  if (!url || !LOOPBACK.has(url.hostname) || url.port !== phaseApiPort()) {
    throw new Error(
      `Refusing to run the signed-in tests against ${config.url || "an empty URL"}: only Phase's local Supabase (port ${phaseApiPort()}) is allowed.`
    );
  }
  if (!config.publishableKey || !config.serviceRoleKey) throw new Error("`supabase status` returned no API keys.");
  let mailUrl: URL | undefined;
  try {
    mailUrl = new URL(config.mailUrl);
  } catch {
    // Reported below.
  }
  if (!mailUrl || !LOOPBACK.has(mailUrl.hostname)) {
    throw new Error("The local Supabase has no mail catcher on this machine. Start it with `npm run supabase:start`.");
  }
  process.env[ENV] = JSON.stringify(config);
  return config;
}

/** Like localSupabase, but null while the stack isn't running (e.g. when only listing tests). */
export function localSupabaseIfRunning(): LocalSupabase | null {
  try {
    return localSupabase();
  } catch {
    return null;
  }
}

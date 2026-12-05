import { execFileSync } from "node:child_process";

/** The local stack's URL and its well-known development keys, from `supabase status`. */
export type LocalSupabase = { url: string; publishableKey: string; serviceRoleKey: string };

const ENV = {
  url: "PHASE_E2E_SUPABASE_URL",
  publishableKey: "PHASE_E2E_SUPABASE_PUBLISHABLE_KEY",
  serviceRoleKey: "PHASE_E2E_SUPABASE_SERVICE_ROLE_KEY",
} as const;

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * Reads the running local Supabase (`supabase start`) once and passes it to the test workers
 * through the environment. Only a loopback URL is accepted, so the tests can never write to the
 * hosted project.
 */
export function localSupabase(): LocalSupabase {
  if (!process.env[ENV.url]) {
    let status: Record<string, string>;
    try {
      status = JSON.parse(execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    } catch (error) {
      throw new Error(
        "The signed-in tests need the local Supabase stack. Start it with `npm run supabase:start` (Docker and the Supabase CLI required).",
        { cause: error },
      );
    }
    process.env[ENV.url] = status.API_URL;
    process.env[ENV.publishableKey] = status.PUBLISHABLE_KEY;
    process.env[ENV.serviceRoleKey] = status.SERVICE_ROLE_KEY;
  }

  const config = {
    url: process.env[ENV.url] ?? "",
    publishableKey: process.env[ENV.publishableKey] ?? "",
    serviceRoleKey: process.env[ENV.serviceRoleKey] ?? "",
  };
  let hostname = "";
  try {
    hostname = new URL(config.url).hostname;
  } catch {
    // Reported below.
  }
  if (!LOOPBACK.has(hostname)) throw new Error(`Refusing to run the signed-in tests against ${config.url || "an empty URL"}: only a local Supabase is allowed.`);
  if (!config.publishableKey || !config.serviceRoleKey) throw new Error("`supabase status` returned no API keys.");
  return config;
}

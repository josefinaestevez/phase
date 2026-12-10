import { z } from "zod";

/**
 * Zod, set up for the Content-Security-Policy: import `z` from here, never from "zod" (ESLint enforces it).
 *
 * Zod checks whether it may compile parsers with `new Function` when it builds an object schema. The policy forbids
 * eval in the browser (lib/security-headers.ts), so the check shows up as a CSP violation on every page. Its
 * interpreted parsers are fast enough here. Every schema module imports this one, so the setting is in place before
 * any schema is built.
 */
z.config({ jitless: true });

export { z };

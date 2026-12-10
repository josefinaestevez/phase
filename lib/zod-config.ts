import { z } from "zod";

/**
 * Zod checks whether it may compile parsers with `new Function`, which the Content-Security-Policy forbids in the
 * browser (lib/security-headers.ts), so the check shows up as a CSP violation on every page. Its interpreted parsers
 * are fast enough here. Imported for its side effect by components/LanguageProvider.tsx, which every page loads.
 */
z.config({ jitless: true });

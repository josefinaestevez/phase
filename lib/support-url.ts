/** The tip jar address to link to, or null when it is unset or not an https URL. */
export function supportUrl(value: string | undefined): string | null {
  const url = value?.trim();
  if (!url || !URL.canParse(url)) return null;
  // The normalized form: a browser would read a raw "https:ko-fi.com/x" as a path on this site.
  const parsed = new URL(url);
  return parsed.protocol === "https:" ? parsed.href : null;
}

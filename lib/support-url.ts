/** The tip jar address to link to, or null when it is unset or not an https URL. */
export function supportUrl(value: string | undefined): string | null {
  const url = value?.trim();
  if (!url) return null;
  // Not URL.canParse: this runs in the browser bundle, and Safari before 17 lacks it.
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  // The normalized form: a browser would read a raw "https:ko-fi.com/x" as a path on this site.
  return parsed.protocol === "https:" ? parsed.href : null;
}

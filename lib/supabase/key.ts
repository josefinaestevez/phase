export function isSupabasePublishableKey(value: string | undefined): value is string {
  return typeof value === "string" && /^sb_publishable_[A-Za-z0-9_-]+$/.test(value);
}

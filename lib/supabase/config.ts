import { isSupabasePublishableKey } from "./key";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfig = url && isSupabasePublishableKey(publishableKey)
  ? { url, publishableKey }
  : null;

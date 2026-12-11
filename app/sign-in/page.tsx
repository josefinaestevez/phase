import { redirect } from "next/navigation";
import SignInView from "@/components/SignInView";
import { authCopy } from "@/lib/auth-copy";
import { pageMetadata } from "@/lib/page-metadata";
import { NEXT_PARAM } from "@/lib/private-pages";
import { signInReturnPath } from "@/lib/safe-redirect";
import { supabaseConfig } from "@/lib/supabase/config";

export const generateMetadata = pageMetadata((language) => authCopy[language].signIn, true);

/**
 * Where proxy.ts sends signed-out visitors of private pages, with the page they asked for in `next`. Once
 * signed in, here or already, the reader goes to `next` if it is a same-origin path, otherwise home.
 */
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Without the Supabase settings there is nothing to sign in to.
  if (!supabaseConfig) redirect("/");
  const params = await searchParams;
  const next = params[NEXT_PARAM];
  return (
    <SignInView
      returnTo={signInReturnPath(typeof next === "string" ? next : null)}
      callbackFailed={params.auth_error === "1"}
    />
  );
}

import { cookies } from "next/headers";
import ResetPassword from "@/components/ResetPassword";
import { authCopy } from "@/lib/auth-copy";
import { pageMetadata } from "@/lib/page-metadata";
import { supabaseConfig } from "@/lib/supabase/config";
import { RECOVERY_FORM_COOKIE } from "@/lib/supabase/recovery";

export const generateMetadata = pageMetadata((language) => authCopy[language].resetPassword, true);

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ invalid?: string | string[] }>;
}) {
  const formId = supabaseConfig && !(await searchParams).invalid
    ? (await cookies()).get(RECOVERY_FORM_COOKIE)?.value
    : undefined;
  return <ResetPassword formId={formId} accountsEnabled={Boolean(supabaseConfig)} />;
}

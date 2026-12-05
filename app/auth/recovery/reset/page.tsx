import { cookies } from "next/headers";
import ResetPassword from "@/components/ResetPassword";
import { authCopy } from "@/lib/auth-copy";
import { pageMetadata } from "@/lib/page-metadata";
import { supabaseConfig } from "@/lib/supabase/config";
import { recoveryFormId } from "@/lib/supabase/recovery";

export const generateMetadata = pageMetadata((language) => authCopy[language].resetPassword, true);

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ invalid?: string | string[] }>;
}) {
  const formId = supabaseConfig && !(await searchParams).invalid
    ? recoveryFormId((await cookies()).getAll())
    : undefined;
  return <ResetPassword formId={formId} accountsEnabled={Boolean(supabaseConfig)} />;
}

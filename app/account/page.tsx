import { redirect } from "next/navigation";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string | string[] }>;
}) {
  redirect((await searchParams).auth_error === "1" ? "/?auth_error=1" : "/");
}

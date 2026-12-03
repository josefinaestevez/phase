import AccountView from "@/components/AccountView";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string | string[] }>;
}) {
  return <AccountView callbackFailed={(await searchParams).auth_error === "1"} />;
}

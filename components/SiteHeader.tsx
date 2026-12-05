"use client";

import { Header } from "@josefinaestevez/ui";
import Link from "next/link";
import AccountMenu from "@/components/AccountMenu";
import { useLanguage } from "@/components/LanguageProvider";

export type Section = "transits" | "chart" | null;

/** The inner pages' header: the two calculators, and the account menu on the right. */
export default function SiteHeader({ active }: { active: Section }) {
  const { copy } = useLanguage();
  return (
    <Header
      brand="Phase"
      brandLabel={copy.home}
      linkComponent={Link}
      navLabel={copy.mainNav}
      className="max-sm:flex-col max-sm:items-stretch max-sm:gap-1 max-sm:px-4 max-sm:py-2 max-sm:[&>div]:justify-between max-sm:[&>div]:gap-3 max-sm:[&>div>nav>ul]:gap-3 [&>div>nav_a]:whitespace-nowrap"
      items={[
        { href: "/transits", label: copy.transits, active: active === "transits" },
        { href: "/chart", label: copy.birthChart, active: active === "chart" },
      ]}
      actions={<AccountMenu />}
    />
  );
}

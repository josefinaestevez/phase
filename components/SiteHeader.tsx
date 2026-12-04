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
      items={[
        { href: "/transits", label: copy.transits, active: active === "transits" },
        { href: "/transits?view=chart", label: copy.birthChart, active: active === "chart" },
      ]}
      actions={<AccountMenu />}
    />
  );
}

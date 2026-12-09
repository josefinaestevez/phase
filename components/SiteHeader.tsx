"use client";

import { Header } from "@josefinaestevez/ui";
import Link from "next/link";
import AccountMenu from "@/components/AccountMenu";
import { useLanguage } from "@/components/LanguageProvider";

export type Section = "transits" | "chart" | "solar-return" | null;

/** The inner pages' header: the three calculators, and the account menu on the right. */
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
        { href: "/chart", label: copy.birthChart, active: active === "chart" },
        { href: "/solar-return", label: copy.solarReturn, active: active === "solar-return" },
      ]}
      actions={<AccountMenu />}
    />
  );
}

"use client";

import { Header } from "@josefinaestevez/ui";
import Link from "next/link";
import AccountMenu from "@/components/AccountMenu";
import { useLanguage } from "@/components/LanguageProvider";

export type Section = "transits" | "chart" | "solar-return" | "synastry" | null;

/** The inner pages' header: the four calculators, and the account menu on the right. */
export default function SiteHeader({ active }: { active: Section }) {
  const { copy, href } = useLanguage();
  return (
    <Header
      brand="Phase"
      brandHref={href("/")}
      brandLabel={copy.home}
      linkComponent={Link}
      navLabel={copy.mainNav}
      items={[
        { href: href("/transits"), label: copy.transits, active: active === "transits" },
        { href: href("/chart"), label: copy.birthChart, active: active === "chart" },
        { href: href("/solar-return"), label: copy.solarReturn, active: active === "solar-return" },
        { href: href("/synastry"), label: copy.synastry, active: active === "synastry" },
      ]}
      actions={<AccountMenu />}
    />
  );
}

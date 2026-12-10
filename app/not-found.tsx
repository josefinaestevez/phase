import { Header, NotFound as NotFoundContent } from "@josefinaestevez/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { pageCopy } from "@/lib/page-copy";
import { localizedHref } from "@/lib/localized-href";
import { getRequestLanguage } from "@/lib/request-language";

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getRequestLanguage();
  return { title: `${pageCopy[language].notFoundTitle} · Phase` };
}

export default async function NotFound() {
  const { language } = await getRequestLanguage();
  const copy = pageCopy[language];

  return (
    <>
      <Header brand="Phase" brandHref={localizedHref("/", language)} brandLabel={copy.home} linkComponent={Link} />
      <main className="flex w-full flex-1 flex-col items-center justify-center">
        <NotFoundContent
          title={copy.notFoundTitle}
          message={copy.notFoundBody}
          homeHref={localizedHref("/", language)}
          homeLabel={copy.backHome}
          linkComponent={Link}
        >
          <Link href={localizedHref("/transits", language)} className="text-arcana-accent underline underline-offset-4">
            {copy.transits}
          </Link>
        </NotFoundContent>
      </main>
    </>
  );
}

import { buttonVariants, Header } from "@josefinaestevez/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { pageCopy } from "@/lib/page-copy";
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
      <Header brand="Phase" brandLabel={copy.home} linkComponent={Link} />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12 text-center">
        <p className="mb-2 text-sm text-arcana-accent">404</p>
        <h1 className="font-serif text-4xl text-arcana-parchment">{copy.notFoundTitle}</h1>
        <p className="mt-3 text-arcana-mist">{copy.notFoundBody}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonVariants()}>{copy.backHome}</Link>
          <Link href="/transits" className={buttonVariants({ variant: "ghost" })}>{copy.transits}</Link>
        </div>
      </main>
    </>
  );
}

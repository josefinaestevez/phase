"use client";

import { Button, buttonVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const { copy, href } = useLanguage();

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <h1 className="font-serif text-4xl text-arcana-parchment">{copy.errorTitle}</h1>
      <p className="mt-3 text-arcana-mist">{copy.pageError}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={retry}>{copy.retryPage}</Button>
        <Link href={href("/")} className={buttonVariants({ variant: "ghost" })}>
          {copy.backHome}
        </Link>
      </div>
    </main>
  );
}

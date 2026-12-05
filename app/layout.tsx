import { LanguageProvider, PhaseFooter } from "@/components/LanguageProvider";
import { socialMetadata } from "@/lib/page-metadata";
import { getRequestLanguage } from "@/lib/request-language";
import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await getRequestLanguage();
  const deploymentHost = process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_URL : undefined;
  const metadataHost = deploymentHost ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "phase-sandy.vercel.app";
  return {
    metadataBase: new URL(`https://${metadataHost}`),
    title: "Phase",
    ...socialMetadata(language, "Phase"),
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { language, hasPreference } = await getRequestLanguage();
  return (
    <html lang={language} className={`${cormorant.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <LanguageProvider language={language} hasPreference={hasPreference}>
          {children}
          <PhaseFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}

import { LanguageProvider, PhaseFooter } from "@/components/LanguageProvider";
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

export const metadata: Metadata = {
  title: "Phase",
  description:
    "Understand the planetary transits active in your life right now, explained in plain language.",
};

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

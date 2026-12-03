import { Footer, MORE_BY_JOSEFINA } from "@josefinaestevez/ui";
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
  title: "Phase — Your planetary transits, today",
  description:
    "Understand the planetary transits active in your life right now, explained in plain language.",
};

const moreBy = MORE_BY_JOSEFINA.filter(({ label }) => label !== "Phase");

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <Footer moreBy={moreBy} />
      </body>
    </html>
  );
}

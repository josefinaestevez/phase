import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Phase — Your planetary transits, today",
  description:
    "Understand the planetary transits active in your life right now, explained in plain language.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}

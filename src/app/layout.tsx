import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/geist-sans/latin.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaisaPilot — Your money, your decisions",
  description: "A thoughtful workspace to understand your money, plan ahead, and make confident financial decisions.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

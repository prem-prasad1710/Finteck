import type { Metadata } from "next";
import "@fontsource/geist-sans/latin.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaisaPilot — Your money, your decisions",
  description: "A thoughtful workspace to understand your money, plan ahead, and make confident financial decisions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

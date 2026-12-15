import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Briefloop",
  description: "From market changes to meeting-ready decks — Brightloop growth workspace",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
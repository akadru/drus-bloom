import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dru's Bloom",
  description: "Team operating system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

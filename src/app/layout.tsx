import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cafe OS — Run your entire cafe",
  description:
    "Cafe OS is a complete operating system for cafes: POS, KDS, inventory, suppliers, expenses, and owner analytics — in one place.",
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

import Soundtrack from "@/components/Soundtrack/Soundtrack";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyGallery — Tom Rick Photography",
  description: "A personal photographic archive organized through time.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<Soundtrack /></body>
    </html>
  );
}

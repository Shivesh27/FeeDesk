import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FeeDesk | College Fee Management",
  description: "A clear, reliable fee desk for intermediate colleges."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

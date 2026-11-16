import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
const inter = Inter({ subsets: ["latin"], variable: "--f-inter", display: "swap" });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--f-space", display: "swap" });
export const metadata: Metadata = { title: "Suspend-cy Studio", description: "AI-powered digital creative agency by Pantas Group. Social media management, brand development, performance ads, video, and design." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${inter.variable} ${space.variable}`}><body>{children}</body></html>;
}

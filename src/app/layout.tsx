import type { Metadata } from "next";
import { IBM_Plex_Mono, Urbanist } from "next/font/google";
import { profileData } from "@/data/profileData";
import "./globals.css";

const displaySans = Urbanist({
  variable: "--font-display-sans",
  subsets: ["latin"],
  display: "swap",
});

const displayMono = IBM_Plex_Mono({
  variable: "--font-display-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const { name, headline, summary } = profileData.identity;

export const metadata: Metadata = {
  title: `${name} — ${headline}`,
  description: summary,
  openGraph: {
    title: `${name} — ${headline}`,
    description: summary,
    type: "profile",
  },
  twitter: {
    card: "summary",
    title: `${name} — ${headline}`,
    description: summary,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${displaySans.variable} ${displayMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}

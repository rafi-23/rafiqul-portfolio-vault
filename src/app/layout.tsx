import type { Metadata } from "next";
import { IBM_Plex_Mono, Newsreader, Source_Sans_3 } from "next/font/google";
import { profileData } from "@/data/profileData";
import "./globals.css";

const editorialSans = Source_Sans_3({
  variable: "--font-editorial-sans",
  subsets: ["latin"],
  display: "swap",
});

const editorialSerif = Newsreader({
  variable: "--font-editorial-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const editorialMono = IBM_Plex_Mono({
  variable: "--font-editorial-mono",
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
      className={`${editorialSans.variable} ${editorialSerif.variable} ${editorialMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}

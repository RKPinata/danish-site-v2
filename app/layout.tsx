import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import localFont from "next/font/local";
import { profile } from "@/content/site";
import { SPACE } from "@/lib/cosmos/palette";
import "./globals.css";

const text = Mona_Sans({
  variable: "--font-mona",
  subsets: ["latin"],
  axes: ["wdth"],
});

const display = localFont({
  src: "../public/fonts/WildWorld.otf",
  variable: "--font-wild-world",
  display: "swap",
  // One weight, declared for all of them, so nothing fakes a bolder one.
  weight: "400 900",
  // The font draws accented letters without their accents. Leave those to Mona Sans.
  declarations: [{ prop: "unicode-range", value: "U+20-7E" }],
});

const title = `${profile.name}, ${profile.title.toLowerCase()}`;

export const metadata: Metadata = {
  title,
  description: profile.description,
  openGraph: { title, description: profile.description, type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: SPACE,
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${text.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* Pins the scroll scenes from the first paint. Without scripts the page is a plain document. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.dataset.js=''" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

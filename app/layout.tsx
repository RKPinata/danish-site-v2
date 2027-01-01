import type { Metadata } from "next";
import { JetBrains_Mono, Mona_Sans, Space_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

/** Everything you read. The width axis lets headings sit next to the very wide Wild World. */
const monaSans = Mona_Sans({
  variable: "--font-mona-sans",
  subsets: ["latin"],
  axes: ["wdth"],
});

/** Only the LAUNCH control in the cockpit. */
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

/** Code, and the cockpit's readouts. */
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

/** Names only: Danish, and the companies. */
const wildWorld = localFont({
  src: "../public/fonts/WildWorld.otf",
  variable: "--font-wild-world",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Danish | Product frontend engineer",
  description:
    "Danish is a product frontend engineer in Kuala Lumpur, working on AI Agents and Workflows at respond.io.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${monaSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${wildWorld.variable} font-sans antialiased bg-[var(--space-black)] text-[var(--star-white)]`}
      >
        {children}
      </body>
    </html>
  );
}

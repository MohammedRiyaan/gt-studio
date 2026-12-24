import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// The font files are stored in the project, so nothing is loaded from Google.
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
});

const sourceSerif = localFont({
  src: "./fonts/source-serif-4-latin-wght-normal.woff2",
  weight: "200 900",
  variable: "--font-source-serif",
});

export const metadata: Metadata = {
  title: { default: "School Video Maker", template: "%s | School Video Maker" },
  description: "Turns school event photos and clips into finished videos.",
  // The site is private, so ask search engines not to list it.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#031835",
  // Lets the navy colour reach the edges of iPhones with a notch.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body className="bg-canvas font-sans text-navy antialiased">{children}</body>
    </html>
  );
}

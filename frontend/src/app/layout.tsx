import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { themeScript } from "@/lib/theme";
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
  title: { default: "GT Studio", template: "%s | GT Studio" },
  description: "Turns school event photos and clips into finished videos.",
  // The site is private, so ask search engines not to list it.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark", // The browser then knows both modes before it has read the CSS.
  // The page's colours in globals.css. The theme switch changes them when somebody chooses.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1f7fd" },
    { media: "(prefers-color-scheme: dark)", color: "#031835" },
  ],
  // Lets the colours reach the edges of iPhones with a notch.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script below may already have marked <html> when React looks at it.
    <html
      lang="en"
      className={`${inter.variable} ${sourceSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}

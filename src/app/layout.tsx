import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import { AsciiTransition } from "@/components/AsciiTransition";
import "./globals.css";

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DataDirectory",
  description:
    "Search open datasets across DataCite, Hugging Face, GBIF, government portals, GitHub, and other public catalogs.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${instrument.variable} h-full antialiased`}>
      <body className="min-h-full bg-white text-black">
        {children}
        <AsciiTransition />
      </body>
    </html>
  );
}

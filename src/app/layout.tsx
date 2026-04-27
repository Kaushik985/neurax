import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "NeurAX — Biosignal + Tribe V2 Stress Analysis",
  description: "Real-time EEG/ECG biosignal visualization with Tribe V2 stress prediction and focus tracking",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased h-full min-h-screen bg-stone-100 overflow-x-hidden`}>
        <div className="min-h-screen w-full max-w-full">{children}</div>
      </body>
    </html>
  );
}

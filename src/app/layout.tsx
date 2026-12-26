import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { isSampleDataEnabled } from "@/lib/sampleData/enabled";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tallyo",
  description: "See your favorite sports teams' scores!",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {isSampleDataEnabled() && (
          <div className="bg-amber-200 p-1 text-center font-mono text-sm text-gray-900">
            Preview with sample data, not real scores
          </div>
        )}
        {children}
        <Analytics />
      </body>
    </html>
  );
}

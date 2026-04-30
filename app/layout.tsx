import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "Guess The Year",
  description: "Listen to a live recording. Guess the year. How many can you get right?",
};

export const viewport: Viewport = {
  themeColor: "#0e0f12",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[var(--gty-bg)] text-[var(--gty-text)]">
        {/* Mobile-first: lock to a 375px column on wider screens, edge-to-edge on phones. */}
        <div className="mx-auto flex min-h-[100dvh] w-full max-w-[420px] flex-col bg-[var(--gty-bg)]">
          {children}
        </div>
      </body>
    </html>
  );
}

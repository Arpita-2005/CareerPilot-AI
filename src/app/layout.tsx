import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "CareerPilot AI — from career confusion to a clear plan",
  description:
    "An AI-powered career development platform: discover career paths, assess skills, find gaps, generate a personalised roadmap, pick projects and track progress.",
};

// Applied before first paint so a student who chose the dark theme never sees a
// light flash on load. Light is the default.
const THEME_BOOTSTRAP = `try{var t=localStorage.getItem('cp-theme');document.documentElement.dataset.theme=(t==='dark')?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

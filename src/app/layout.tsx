import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareerPilot AI — from career confusion to a clear plan",
  description:
    "An AI-powered career development platform: discover career paths, assess skills, find gaps, generate a personalised roadmap, pick projects and track progress.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

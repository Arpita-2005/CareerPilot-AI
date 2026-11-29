import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareerPilot AI — from career confusion to a clear plan",
  description:
    "An AI-powered career development platform: discover career paths, assess skills, find gaps, generate a personalised roadmap, pick projects and track progress.",
};

// Applied before first paint so a student who chose the light theme never sees a
// dark flash on load.
const THEME_BOOTSTRAP = `try{var t=localStorage.getItem('cp-theme');if(t==='light'){document.documentElement.dataset.theme='light';}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

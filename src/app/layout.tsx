import type { Metadata } from "next";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://q88d7q53mx.dev.ap-jt.com";
const DESCRIPTION =
  "From career confusion to a clear plan: explore careers, test your real skills, close gaps and follow a roadmap built around the hours you actually have.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "CareerPilot AI",
  description: DESCRIPTION,
  applicationName: "CareerPilot AI",
  authors: [{ name: "CareerPilot AI" }],
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
  },
  openGraph: {
    title: "CareerPilot AI",
    description: DESCRIPTION,
    siteName: "CareerPilot AI",
    type: "website",
    url: SITE_URL,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "CareerPilot AI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CareerPilot AI",
    description: DESCRIPTION,
    images: ["/og.png"],
  },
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

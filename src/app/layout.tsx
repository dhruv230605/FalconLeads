import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import { listRuns } from "@/lib/db/repository";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "FalconLeads — Zamp Outreach Research",
  description:
    "FalconLeads researches target companies, verifies workflow ownership, and prepares grounded outreach drafts for Zamp AI.",
};

export const dynamic = "force-dynamic";

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var t = localStorage.getItem('falconleads_theme') || 'system';
    var d = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', d);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let runCount = 0;
  try {
    runCount = listRuns({ limit: 200 }).length;
  } catch {
    runCount = 0;
  }

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <PreferencesProvider>
          <AppShell runCount={runCount}>{children}</AppShell>
        </PreferencesProvider>
      </body>
    </html>
  );
}

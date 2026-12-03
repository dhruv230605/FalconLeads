"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Clock,
  Compass,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";

function FalconEmblem({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="9" fill="#0B192F" />
      <path
        d="M7.5 11.5L18.5 8L15.5 14.2L24.5 12L13.2 24L15.2 16.8L7.5 11.5Z"
        fill="#2DD4BF"
      />
      <path
        d="M15.5 14.2L24.5 12L18.2 17.5L15.2 16.8L15.5 14.2Z"
        fill="#0D7A6F"
      />
    </svg>
  );
}

export function AppShell({
  children,
  runCount,
}: {
  children: React.ReactNode;
  runCount: number;
}) {
  const pathname = usePathname();
  const { resolvedTheme, hydrated, cycleQuickTheme } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isResearch = pathname === "/";
  const isHistory = pathname.startsWith("/history");
  const isSettings = pathname.startsWith("/settings");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const ThemeIcon = hydrated && resolvedTheme === "dark" ? Sun : Moon;
  const themeTooltip =
    hydrated && resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  const navContent = (onNavigate?: () => void) => (
    <>
      <div className="space-y-6">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF]"
        >
          <FalconEmblem className="h-7 w-7 shrink-0" />
          <span className="text-[15px] font-bold tracking-tight text-[#0B192F] dark:text-white">
            FalconLeads
          </span>
        </Link>

        <div className="flex items-center gap-2 rounded-2xl border border-[#DCE3EE] bg-white px-3 py-2 shadow-2xs dark:border-[#1E2D47] dark:bg-[#111B2E]">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#E3E8F0] bg-[#F5F8FC] text-[#0B192F] dark:border-[#233350] dark:bg-[#0A111F] dark:text-teal-300">
            <Building2 className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            Zamp AI
          </span>
        </div>

        <nav className="space-y-1" aria-label="Main navigation">
          <Link
            href="/"
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
              isResearch
                ? "bg-[#0B192F] text-white shadow-xs dark:bg-teal-500 dark:text-[#052023] dark:font-semibold"
                : "text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#17243B] dark:hover:text-white"
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span>Research</span>
          </Link>

          <Link
            href="/history"
            onClick={onNavigate}
            className={`flex items-center justify-between gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
              isHistory
                ? "bg-[#0B192F] text-white shadow-xs dark:bg-teal-500 dark:text-[#052023] dark:font-semibold"
                : "text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#17243B] dark:hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0" />
              <span>History</span>
            </span>
            {runCount > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                  isHistory
                    ? "bg-white/15 text-white dark:bg-[#052023]/15 dark:text-[#052023]"
                    : "bg-[#E7F5F3] text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300"
                }`}
              >
                {runCount}
              </span>
            )}
          </Link>
        </nav>
      </div>

      {/* Bottom Settings + Quick Theme Switch */}
      <div className="space-y-2.5 border-t border-[#DCE3EE] pt-3.5 dark:border-[#1A263D]">
        <div className="flex items-center gap-1.5">
          <Link
            href="/settings"
            onClick={onNavigate}
            className={`flex flex-1 items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
              isSettings
                ? "bg-[#0B192F] text-white shadow-xs dark:bg-teal-500 dark:text-[#052023] dark:font-semibold"
                : "text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#17243B] dark:hover:text-white"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Settings</span>
          </Link>

          <button
            type="button"
            onClick={cycleQuickTheme}
            aria-label={themeTooltip}
            title={themeTooltip}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE3EE] bg-white text-slate-600 transition hover:border-[#0D7A6F] hover:text-[#0D7A6F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300 dark:focus-visible:ring-[#2DD4BF]"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>
        </div>

        <p className="px-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Zamp PS-3 Prototype
        </p>
      </div>
    </>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop Quiet Slim Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-56 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#DCE3EE] lg:bg-[#F5F8FC]/90 lg:px-4 lg:py-5 lg:backdrop-blur-md dark:lg:border-[#1A263D] dark:lg:bg-[#0C1424]/95">
        {navContent()}
      </aside>

      {/* Mobile Slim Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#DCE3EE] bg-[#F5F8FC]/95 px-4 py-3 backdrop-blur-md lg:hidden dark:border-[#1A263D] dark:bg-[#0C1424]/95">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-sidebar"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE3EE] bg-white text-slate-700 transition hover:border-[#0D7A6F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-200"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F]"
          >
            <FalconEmblem className="h-7 w-7 shrink-0" />
            <span className="text-sm font-bold tracking-tight text-[#0B192F] dark:text-white">
              FalconLeads
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/history"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              isHistory
                ? "bg-[#0B192F] text-white dark:bg-teal-500 dark:text-[#052023]"
                : "border border-[#DCE3EE] bg-white text-slate-700 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-200"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>History</span>
          </Link>

          <button
            type="button"
            onClick={cycleQuickTheme}
            aria-label={themeTooltip}
            title={themeTooltip}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE3EE] bg-white text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300"
          >
            <ThemeIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Collapsible Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#080E1A]/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="mobile-sidebar"
            role="dialog"
            aria-label="Navigation drawer"
            className="relative z-10 flex h-full w-64 flex-col justify-between border-r border-[#DCE3EE] bg-[#F5F8FC] px-4 py-5 shadow-2xl dark:border-[#1A263D] dark:bg-[#0C1424]"
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE3EE] bg-white text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Grid */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

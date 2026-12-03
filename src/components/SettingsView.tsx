"use client";

import { useState } from "react";
import { Check, Globe, History, Monitor, Moon, Sun } from "lucide-react";
import {
  usePreferences,
  type ThemePreference,
} from "@/components/PreferencesProvider";
import type { ExecutionMode } from "@/lib/types";

export function SettingsView() {
  const { theme, resolvedTheme, defaultMode, setTheme, setDefaultMode } =
    usePreferences();
  const [savedBanner, setSavedBanner] = useState(false);

  function flashSaved() {
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  }

  function handleTheme(next: ThemePreference) {
    setTheme(next);
    flashSaved();
  }

  function handleMode(next: ExecutionMode) {
    setDefaultMode(next);
    flashSaved();
  }

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    detail: string;
    icon: typeof Sun;
  }> = [
    {
      value: "light",
      label: "Light",
      detail: "Cool slate canvas with crisp white surfaces",
      icon: Sun,
    },
    {
      value: "dark",
      label: "Dark",
      detail: "Deep midnight navy with high-contrast teal",
      icon: Moon,
    },
    {
      value: "system",
      label: "System",
      detail: `Matches OS preference (currently ${resolvedTheme})`,
      icon: Monitor,
    },
  ];

  const modeOptions: Array<{
    value: ExecutionMode;
    label: string;
    detail: string;
    icon: typeof History;
  }> = [
    {
      value: "replay",
      label: "Replay",
      detail: "Saved snapshots · Free",
      icon: History,
    },
    {
      value: "live",
      label: "Research",
      detail: "Live web search · Uses OpenAI API",
      icon: Globe,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B192F] dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Appearance and default run behavior are saved locally across reloads.
          </p>
        </div>

        {savedBanner && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/70 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5" />
            Preferences saved
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Appearance Card */}
        <section className="rounded-3xl border border-[#D8E1EC] bg-white p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
          <h2 className="text-base font-bold text-[#0B192F] dark:text-white">
            Appearance
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Choose how FalconLeads looks across Research, History, and Run Detail.
          </p>

          <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Appearance theme">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleTheme(opt.value)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
                    active
                      ? "border-[#0D7A6F] bg-[#E7F5F3]/70 dark:border-teal-500 dark:bg-teal-950/50"
                      : "border-[#DCE3EE] bg-[#F5F8FC] hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:hover:bg-[#162238]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? "bg-[#0D7A6F] text-white dark:bg-teal-500 dark:text-[#052023]"
                          : "border border-[#DCE3EE] bg-white text-slate-600 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#0B192F] dark:text-white">
                        {opt.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {opt.detail}
                      </div>
                    </div>
                  </div>

                  {active && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D7A6F] text-white dark:bg-teal-500 dark:text-[#052023]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Default Research Mode Card */}
        <section className="rounded-3xl border border-[#D8E1EC] bg-white p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
          <h2 className="text-base font-bold text-[#0B192F] dark:text-white">
            Default research mode
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Preselected mode whenever you open the Research screen.
          </p>

          <div
            className="mt-4 space-y-2.5"
            role="radiogroup"
            aria-label="Default research mode"
          >
            {modeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = defaultMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleMode(opt.value)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
                    active
                      ? "border-[#0D7A6F] bg-[#E7F5F3]/70 dark:border-teal-500 dark:bg-teal-950/50"
                      : "border-[#DCE3EE] bg-[#F5F8FC] hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:hover:bg-[#162238]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? "bg-[#0D7A6F] text-white dark:bg-teal-500 dark:text-[#052023]"
                          : "border border-[#DCE3EE] bg-white text-slate-600 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#0B192F] dark:text-white">
                        {opt.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {opt.detail}
                      </div>
                    </div>
                  </div>

                  {active && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0D7A6F] text-white dark:bg-teal-500 dark:text-[#052023]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

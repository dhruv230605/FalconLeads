"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { usePreferences } from "@/components/PreferencesProvider";
import type { ExecutionMode } from "@/lib/types";

interface SamplePreset {
  id: string;
  company: string;
  tag: string;
  companyInput: string;
  contactInput: string;
  fixtureKey: string;
}

const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: "on-energy-happy",
    company: "ON.energy",
    tag: "Ready draft",
    companyInput: "ON.energy",
    contactInput: "",
    fixtureKey: "on-energy",
  },
  {
    id: "uber-freight-held",
    company: "Uber Freight",
    tag: "DocAI hold",
    companyInput: "Uber Freight",
    contactInput: "",
    fixtureKey: "uber-freight",
  },
  {
    id: "on-energy-mismatch",
    company: "ON.energy",
    tag: "Wrong owner",
    companyInput: "on.energy",
    contactInput: "Marcus Vance, VP of Field Construction",
    fixtureKey: "on-energy",
  },
  {
    id: "crestline-conflict",
    company: "Crestline Supply",
    tag: "Conflict hold",
    companyInput: "Crestline Supply Corp",
    contactInput: "",
    fixtureKey: "crestline-conflict",
  },
  {
    id: "mercury-disambiguate",
    company: "Mercury",
    tag: "Disambiguate",
    companyInput: "Mercury",
    contactInput: "",
    fixtureKey: "mercury-ambiguous",
  },
];

export function NewRunForm() {
  const router = useRouter();
  const { defaultMode, hydrated } = usePreferences();

  const [companyInput, setCompanyInput] = useState("");
  const [contactInput, setContactInput] = useState("");
  const [executionMode, setExecutionMode] = useState<ExecutionMode>("replay");
  const [modeTouched, setModeTouched] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [selectedFixtureKey, setSelectedFixtureKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !modeTouched) {
      setExecutionMode(defaultMode);
    }
  }, [hydrated, defaultMode, modeTouched]);

  function applyPreset(preset: SamplePreset) {
    setCompanyInput(preset.companyInput);
    setContactInput(preset.contactInput);
    setSelectedFixtureKey(preset.fixtureKey);
    setSelectedPresetId(preset.id);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyInput.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyInput: companyInput.trim(),
          contactInput: contactInput.trim(),
          executionMode,
          fixtureKey: executionMode === "replay" ? selectedFixtureKey : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to start research run.");
        setSubmitting(false);
        return;
      }
      router.push(`/runs/${data.runId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error submitting run.");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Compact Brand Hero */}
      <section className="relative pt-1 sm:pt-2">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
          {/* Left Copy (Desktop) + Compact Mobile Header Row */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[34px] font-bold tracking-[-0.03em] leading-[1.06] text-[#0B192F] sm:text-5xl lg:text-[54px] dark:text-white">
                FalconLeads
              </h1>

              {/* Mobile-only compact Falcon (keeps company input easy to reach) */}
              <div
                aria-hidden="true"
                className="relative shrink-0 w-[132px] aspect-[2/1] pointer-events-none select-none md:hidden"
              >
                <div className="falcon-halo absolute -inset-3 rounded-full blur-xl" />
                <Image
                  src="/images/falcon-hero.png"
                  alt=""
                  width={1024}
                  height={512}
                  priority
                  sizes="132px"
                  className="falcon-glide relative h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(11,25,47,0.18)] dark:drop-shadow-[0_10px_22px_rgba(0,0,0,0.5)]"
                />
              </div>
            </div>

            <p className="max-w-xl text-sm text-slate-600 sm:text-base dark:text-slate-300">
              Find what to automate, who owns it, and why now.
            </p>
          </div>

          {/* Desktop Reserved-Space Robotic Falcon facing inward */}
          <div className="relative hidden md:block md:w-[290px] lg:w-[370px] shrink-0 aspect-[2/1] pointer-events-none select-none">
            <div
              aria-hidden="true"
              className="falcon-halo absolute -inset-6 rounded-full blur-2xl"
            />
            <Image
              src="/images/falcon-hero.png"
              alt="Robotic falcon illustration"
              width={1024}
              height={512}
              priority
              sizes="(min-width: 1024px) 370px, 290px"
              className="falcon-glide relative h-full w-full object-contain drop-shadow-[0_16px_26px_rgba(11,25,47,0.2)] dark:drop-shadow-[0_18px_28px_rgba(0,0,0,0.58)]"
            />
          </div>
        </div>
      </section>

      {/* Working Research Form Panel */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[24px] border border-[#D8E1EC] bg-white p-5 shadow-[0_16px_44px_-22px_rgba(11,25,47,0.16)] sm:p-7 dark:border-[#1E2D47] dark:bg-[#0E1728] dark:shadow-[0_18px_48px_-20px_rgba(0,0,0,0.6)]"
      >
        <h2 className="text-lg font-bold tracking-tight text-[#0B192F] sm:text-xl dark:text-white">
          Research a company
        </h2>

        {/* Row 1: Primary Company Input + Primary CTA */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <label htmlFor="company-input" className="sr-only">
              Company or domain
            </label>
            <input
              id="company-input"
              type="text"
              required
              value={companyInput}
              onChange={(e) => {
                setCompanyInput(e.target.value);
                setSelectedFixtureKey(null);
                setSelectedPresetId(null);
              }}
              placeholder="Company or domain"
              className="h-12 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-sm font-medium text-[#0B192F] placeholder:font-normal placeholder:text-slate-400 transition focus:border-[#0D7A6F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0D7A6F]/15 sm:h-[52px] sm:text-[15px] dark:border-[#243656] dark:bg-[#09101D] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-[#0B1424] dark:focus:ring-teal-400/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !companyInput.trim()}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0D7A6F] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#0A645B] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0D7A6F]/30 sm:h-[52px] sm:px-7 dark:bg-[#2DD4BF] dark:text-[#042124] dark:hover:bg-[#5EEAD4] dark:focus-visible:ring-[#2DD4BF]/35"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Starting...
              </>
            ) : (
              "Run research"
            )}
          </button>
        </div>

        {/* Row 2: Visually Secondary Optional Contact + Mode Selector */}
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <label htmlFor="contact-input" className="sr-only">
              Optional contact name or role
            </label>
            <input
              id="contact-input"
              type="text"
              value={contactInput}
              onChange={(e) => setContactInput(e.target.value)}
              placeholder="Optional contact name or role"
              className="h-11 w-full rounded-xl border border-[#DCE3EE] bg-[#F5F8FC] px-4 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-[#0D7A6F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/15 dark:border-[#1E2D47] dark:bg-[#0A111F] dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-[#0D1628]"
            />
          </div>

          <div
            role="radiogroup"
            aria-label="Execution mode"
            className="inline-grid h-11 shrink-0 grid-cols-2 rounded-xl border border-[#DCE3EE] bg-[#F5F8FC] p-1 dark:border-[#1E2D47] dark:bg-[#0A111F]"
          >
            <button
              type="button"
              role="radio"
              aria-checked={executionMode === "live"}
              onClick={() => {
                setExecutionMode("live");
                setModeTouched(true);
              }}
              title="Live web search (uses OpenAI API)"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
                executionMode === "live"
                  ? "bg-[#E7F5F3] font-semibold text-[#0D7A6F] shadow-2xs dark:bg-teal-950/90 dark:text-teal-300"
                  : "font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <span>Research</span>
              <span className="text-[10px] opacity-70">API</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={executionMode === "replay"}
              onClick={() => {
                setExecutionMode("replay");
                setModeTouched(true);
              }}
              title="Saved snapshots (Free)"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
                executionMode === "replay"
                  ? "bg-white font-semibold text-[#0B192F] shadow-2xs dark:bg-[#17243B] dark:text-white"
                  : "font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <span>Replay</span>
              <span className="text-[10px] opacity-70">Free</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs sm:text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {error}
          </div>
        )}
      </form>

      {/* Sample Scenarios */}
      <section aria-labelledby="examples-heading" className="space-y-3">
        <h2
          id="examples-heading"
          className="text-sm font-semibold text-slate-700 dark:text-slate-200"
        >
          Sample scenarios
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SAMPLE_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`group flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left transition sm:flex-col sm:items-start sm:justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
                  active
                    ? "border-[#0D7A6F] bg-[#E7F5F3]/80 shadow-2xs dark:border-teal-400 dark:bg-teal-950/55"
                    : "border-[#D8E1EC] bg-white hover:border-[#0D7A6F]/55 hover:bg-[#F7FAFD] dark:border-[#1E2D47] dark:bg-[#0E1728] dark:hover:border-teal-500/60 dark:hover:bg-[#142036]"
                }`}
              >
                <span className="text-sm font-semibold text-[#0B192F] group-hover:text-[#0D7A6F] dark:text-white dark:group-hover:text-teal-300">
                  {preset.company}
                </span>
                <span className="inline-flex w-fit rounded-full bg-[#F2F5F9] px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#09101D] dark:text-slate-300">
                  {preset.tag}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { getUnifiedRunBadge } from "@/lib/status";
import type { RunListItem } from "@/lib/types";

type HistoryFilter = "all" | "ready" | "needs_review" | "held" | "failed";

function BadgeView({ item }: { item: RunListItem }) {
  const badge = getUnifiedRunBadge({
    status: item.status,
    outcome: item.outcome,
    draftVerificationStatus: item.draftVerificationStatus,
    repReviewed: item.repReviewed,
  });

  switch (badge.kind) {
    case "running":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F5F3] px-2.5 py-0.5 text-xs font-semibold text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300">
          <Loader2 className="h-3 w-3 animate-spin" />
          {badge.label}
        </span>
      );
    case "needs_choice":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-300">
          {badge.label}
        </span>
      );
    case "reviewed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/70 dark:text-emerald-300">
          <FileCheck2 className="h-3 w-3" />
          {badge.label}
        </span>
      );
    case "ready":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/70 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          {badge.label}
        </span>
      );
    case "draft_needs_review":
    case "held":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-300">
          <ShieldAlert className="h-3 w-3" />
          {badge.label}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/70 dark:text-rose-300">
          <AlertCircle className="h-3 w-3" />
          {badge.label}
        </span>
      );
  }
}

function formatCompactDate(iso: string) {
  const d = new Date(iso);
  return (
    d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " · " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
}

export function HistoryTable({ initialRuns }: { initialRuns: RunListItem[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialRuns.filter((item) => {
      const badge = getUnifiedRunBadge({
        status: item.status,
        outcome: item.outcome,
        draftVerificationStatus: item.draftVerificationStatus,
        repReviewed: item.repReviewed,
      });

      if (filter === "ready" && badge.kind !== "ready" && badge.kind !== "reviewed") {
        return false;
      }
      if (filter === "needs_review" && badge.kind !== "draft_needs_review") {
        return false;
      }
      if (filter === "held" && badge.kind !== "held" && badge.kind !== "needs_choice") {
        return false;
      }
      if (filter === "failed" && badge.kind !== "failed") {
        return false;
      }

      if (q) {
        const hay = [
          item.companyInput,
          item.verifiedCompanyName ?? "",
          item.verifiedDomain ?? "",
          item.chosenWorkflow ?? "",
          item.verifiedContactName ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialRuns, query, filter]);

  const tabs: Array<{ key: HistoryFilter; label: string }> = [
    { key: "all", label: "All" },
    { key: "ready", label: "Ready" },
    { key: "needs_review", label: "Needs review" },
    { key: "held", label: "Held" },
    { key: "failed", label: "Failed" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B192F] sm:text-3xl dark:text-white">
            History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse completed research runs, held accounts, and outreach drafts.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A6F] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0A645B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:bg-teal-500 dark:text-[#052023] dark:hover:bg-teal-400"
        >
          <Plus className="h-3.5 w-3.5" />
          New research
        </Link>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
                  active
                    ? "bg-[#0B192F] text-white dark:bg-teal-500 dark:text-[#052023]"
                    : "border border-[#DCE3EE] bg-white text-slate-600 hover:bg-slate-50 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300 dark:hover:bg-[#17243B]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, workflow, contact..."
            aria-label="Search runs"
            className="h-9 w-full rounded-full border border-[#DCE3EE] bg-white pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A6F] focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/15 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table / Mobile Cards Panel */}
      <div className="overflow-hidden rounded-3xl border border-[#D8E1EC] bg-white shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {initialRuns.length === 0
                ? "No research runs yet."
                : "No runs match your current search or filter."}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {(query || filter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  className="rounded-full border border-[#DCE3EE] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-200"
                >
                  Reset filters
                </button>
              )}
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A6F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A645B] dark:bg-teal-500 dark:text-[#052023]"
              >
                New research
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Keyboard-Navigable Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="min-w-full divide-y divide-[#EEF2F7] text-left dark:divide-[#1A263D]">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    <th className="px-5 py-3.5">Company</th>
                    <th className="px-4 py-3.5">Workflow</th>
                    <th className="px-4 py-3.5">Contact</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-5 py-3.5 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#18243A]">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      tabIndex={0}
                      role="link"
                      aria-label={`Open run for ${item.verifiedCompanyName || item.companyInput}`}
                      onClick={() => router.push(`/runs/${item.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/runs/${item.id}`);
                        }
                      }}
                      className="group cursor-pointer transition hover:bg-[#F2F6FB] focus-visible:bg-[#E7F5F3]/50 focus-visible:outline-none dark:hover:bg-[#17243B] dark:focus-visible:bg-teal-950/40"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0B192F] group-hover:text-[#0D7A6F] dark:text-white dark:group-hover:text-teal-300">
                            {item.verifiedCompanyName || item.companyInput}
                          </span>
                          <span className="rounded-full bg-[#F2F5F9] px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-[#0A111F] dark:text-slate-300">
                            {item.executionMode === "live" ? "Research" : "Replay"}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {item.verifiedDomain || item.id}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-xs leading-relaxed text-slate-700 max-w-[260px] dark:text-slate-300">
                        {item.chosenWorkflow || (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-xs">
                        {item.verifiedContactName ? (
                          <div>
                            <div className="font-semibold text-[#0B192F] dark:text-slate-100">
                              {item.verifiedContactName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.verifiedContactRoleType
                                ? item.verifiedContactRoleType.replace("_", " ")
                                : item.verifiedContactTitle}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <BadgeView item={item} />
                      </td>

                      <td className="px-4 py-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums dark:text-slate-400">
                        {formatCompactDate(item.createdAt)}
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Link
                          href={`/runs/${item.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE3EE] bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition group-hover:border-[#0D7A6F] group-hover:text-[#0D7A6F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-200 dark:group-hover:border-teal-400 dark:group-hover:text-teal-300"
                        >
                          Open
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul className="divide-y divide-[#EEF2F7] md:hidden dark:divide-[#1A263D]">
              {filtered.map((item) => (
                <li key={item.id} className="p-4">
                  <Link
                    href={`/runs/${item.id}`}
                    className="block space-y-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0B192F] dark:text-white">
                            {item.verifiedCompanyName || item.companyInput}
                          </span>
                          <span className="rounded-full bg-[#F2F5F9] px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-[#0A111F] dark:text-slate-300">
                            {item.executionMode === "live" ? "Research" : "Replay"}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {item.verifiedDomain || item.id}
                        </div>
                      </div>
                      <BadgeView item={item} />
                    </div>

                    {item.chosenWorkflow && (
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        {item.chosenWorkflow}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {item.verifiedContactName
                          ? `${item.verifiedContactName} · ${item.verifiedContactRoleType?.replace("_", " ") ?? ""}`
                          : "No contact"}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[#0D7A6F] dark:text-teal-400">
                        Open <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState, type RefObject } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  Lock,
  ShieldCheck,
} from "lucide-react";
import type { ZampSource } from "@config/zamp";
import { formatReadableSourceLabel } from "@/lib/status";
import type { PersistedEvidenceItem, PersistedSource } from "@/lib/types";

type EvidenceFilter =
  | "all"
  | "fact"
  | "hypothesis"
  | "conflict"
  | "superseded"
  | "inaccessible"
  | "zamp";

function epistemicBadge(type: PersistedEvidenceItem["epistemicType"]) {
  switch (type) {
    case "fact":
      return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60";
    case "hypothesis":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60";
    case "conflict":
      return "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60";
    case "superseded":
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
    case "inaccessible":
      return "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/70 dark:text-orange-300 dark:border-orange-800/60";
  }
}

export function EvidencePanel({
  evidenceItems,
  zampSources,
  sources,
  highlightedIds,
  scrollContainerRef,
}: {
  evidenceItems: PersistedEvidenceItem[];
  zampSources: ZampSource[];
  sources: PersistedSource[];
  highlightedIds: string[];
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
}) {
  const [filter, setFilter] = useState<EvidenceFilter>("all");

  useEffect(() => {
    if (highlightedIds.length === 0) return;
    setFilter("all");
    const firstId = highlightedIds[0];
    const timer = setTimeout(() => {
      const card = document.getElementById(`evidence-card-${firstId}`);
      const container = scrollContainerRef?.current;
      if (card && container && container.scrollHeight > container.clientHeight) {
        const containerRect = container.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        const offset = cardRect.top - containerRect.top + container.scrollTop - 16;
        container.scrollTo({ top: Math.max(0, offset), behavior: "smooth" });
      } else if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [highlightedIds, scrollContainerRef]);

  const dupSources = sources.filter((s) => s.isDuplicate);
  const showTarget = filter !== "zamp";
  const showZamp = filter === "all" || filter === "zamp";

  const filteredTarget = evidenceItems.filter((ev) => {
    if (filter === "all") return true;
    return ev.epistemicType === filter;
  });

  const counts = {
    all: evidenceItems.length + zampSources.length,
    fact: evidenceItems.filter((e) => e.epistemicType === "fact").length,
    hypothesis: evidenceItems.filter((e) => e.epistemicType === "hypothesis").length,
    conflict: evidenceItems.filter((e) => e.epistemicType === "conflict").length,
    superseded: evidenceItems.filter((e) => e.epistemicType === "superseded").length,
    inaccessible: evidenceItems.filter((e) => e.epistemicType === "inaccessible").length,
    zamp: zampSources.length,
  };

  return (
    <div className="space-y-3">
      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", `All (${counts.all})`],
            ["fact", `Facts (${counts.fact})`],
            ["hypothesis", `Hypotheses (${counts.hypothesis})`],
            ["conflict", `Conflicts (${counts.conflict})`],
            ["superseded", `Superseded (${counts.superseded})`],
            ["inaccessible", `Inaccessible (${counts.inaccessible})`],
            ["zamp", `Zamp (${counts.zamp})`],
          ] as Array<[EvidenceFilter, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
              filter === key
                ? "bg-[#0B192F] text-white dark:bg-teal-500 dark:text-[#052023]"
                : "border border-[#DCE3EE] bg-[#F5F8FC] text-slate-600 hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-300 dark:hover:bg-[#17243B]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {dupSources.length > 0 && (
        <div className="rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] px-3 py-2 text-xs text-slate-600 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-400">
          Deduplicated {dupSources.length} source(s):{" "}
          {dupSources.map((d) => `${d.publisher} (dup of ${d.duplicateOfCode})`).join(", ")}.
        </div>
      )}

      {/* Target Evidence Cards */}
      {showTarget && (
        <div className="space-y-2.5">
          {filteredTarget.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#DCE3EE] p-4 text-center text-xs text-slate-500 dark:border-[#233350] dark:text-slate-400">
              No evidence items in this category.
            </p>
          ) : (
            filteredTarget.map((ev) => {
              const isHighlighted = highlightedIds.includes(ev.code);
              return (
                <div
                  key={ev.id}
                  id={`evidence-card-${ev.code}`}
                  className={`rounded-2xl border p-4 transition ${
                    isHighlighted
                      ? "border-[#0D7A6F] bg-[#E7F5F3]/40 ring-2 ring-[#0D7A6F]/25 evidence-highlighted dark:border-teal-400 dark:bg-teal-950/45 dark:ring-teal-400/25"
                      : "border-[#DCE3EE] bg-[#F5F8FC]/70 dark:border-[#233350] dark:bg-[#0A111F]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#0B192F] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white dark:bg-teal-500 dark:text-[#052023]">
                        {ev.code}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${epistemicBadge(
                          ev.epistemicType
                        )}`}
                      >
                        {ev.epistemicType}
                      </span>
                    </div>

                    {ev.quoteVerified ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Quote verified
                      </span>
                    ) : ev.epistemicType === "inaccessible" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 dark:text-orange-400">
                        <Lock className="h-3.5 w-3.5" />
                        Inaccessible
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Unverified quote
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs font-semibold text-[#0B192F] dark:text-slate-100">
                    {ev.supportedFact}
                  </p>

                  <blockquote className="mt-2 rounded-xl border-l-2 border-[#0D7A6F] bg-white px-3 py-2 text-xs italic text-slate-700 dark:border-teal-400 dark:bg-[#111B2E] dark:text-slate-300">
                    &ldquo;{ev.excerpt}&rdquo;
                  </blockquote>

                  {ev.supersededByCode && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <History className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                      <span>{ev.supersedingReason}</span>
                    </div>
                  )}

                  {ev.unresolvedConflict && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Conflicts with {ev.conflictWithCodes.join(", ")}</span>
                    </div>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {ev.publishedDate ? (
                      <span className="font-mono text-[10px]">{ev.publishedDate}</span>
                    ) : (
                      <span />
                    )}
                    <a
                      href={ev.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full items-center gap-1 font-semibold text-[#0D7A6F] hover:underline dark:text-teal-300"
                    >
                      <span className="truncate">
                        {formatReadableSourceLabel(ev.sourceUrl, ev.sourceTitle, ev.publisher)}
                      </span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Zamp Seller Profile Sources */}
      {showZamp && (
        <div className="space-y-2.5 pt-2">
          <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0D7A6F] dark:text-teal-400" />
            Zamp sources
          </h4>
          {zampSources.map((src) => {
            const isHighlighted = highlightedIds.includes(src.id);
            return (
              <div
                key={src.id}
                id={`evidence-card-${src.id}`}
                className={`rounded-2xl border p-3.5 transition ${
                  isHighlighted
                    ? "border-[#0D7A6F] bg-[#E7F5F3]/40 ring-2 ring-[#0D7A6F]/25 evidence-highlighted dark:border-teal-400 dark:bg-teal-950/45 dark:ring-teal-400/25"
                    : "border-[#DCE3EE] bg-[#F5F8FC]/70 dark:border-[#233350] dark:bg-[#0A111F]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="shrink-0 rounded-md bg-[#0D7A6F] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white dark:bg-teal-500 dark:text-[#052023]">
                    {src.id}
                  </span>
                  <span className="truncate text-xs font-semibold text-[#0B192F] dark:text-slate-100">
                    {src.title}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  {src.approvedSummary}
                </p>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D7A6F] hover:underline dark:text-teal-300"
                >
                  <span>{formatReadableSourceLabel(src.url, src.title, "Zamp AI")}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

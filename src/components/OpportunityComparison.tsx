"use client";

import { CheckCircle2, ShieldCheck, Trophy, XCircle } from "lucide-react";
import type { EvaluatedOpportunity } from "@/lib/types";

export function OpportunityComparison({
  opportunities,
  whyWon,
  runnerUpSummary,
}: {
  opportunities: EvaluatedOpportunity[];
  whyWon: string | null;
  runnerUpSummary: string | null;
}) {
  return (
    <div className="space-y-3.5">
      {(whyWon || runnerUpSummary) && (
        <div className="rounded-2xl border border-[#0D7A6F]/25 bg-[#E7F5F3]/60 p-4 text-xs space-y-1.5 dark:border-teal-800/60 dark:bg-teal-950/45">
          {whyWon && (
            <div>
              <span className="font-semibold text-[#0D7A6F] dark:text-teal-300">
                Winner:{" "}
              </span>
              <span className="text-slate-800 dark:text-slate-200">{whyWon}</span>
            </div>
          )}
          {runnerUpSummary && (
            <div>
              <span className="font-semibold text-[#0B192F] dark:text-white">
                Runner-up:{" "}
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                {runnerUpSummary}
              </span>
            </div>
          )}
        </div>
      )}

      {opportunities.map((opp) => (
        <div
          key={opp.id}
          className={`rounded-2xl border p-4 ${
            opp.isSelected
              ? "border-[#0D7A6F]/45 bg-white shadow-2xs dark:border-teal-500/60 dark:bg-[#0A111F]"
              : "border-[#DCE3EE] bg-[#F5F8FC]/70 dark:border-[#233350] dark:bg-[#0A111F]/70"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                {opp.isSelected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F5F3] px-2 py-0.5 text-[10px] font-semibold text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300">
                    <Trophy className="h-3 w-3" />
                    Selected
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {opp.businessFunction}
                </span>
              </div>
              <h3 className="mt-1.5 text-sm font-bold text-[#0B192F] dark:text-white">
                {opp.title}
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                opp.eligible
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
              }`}
            >
              {opp.eligible ? "Eligible" : "Held"} · {opp.score}
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <div>
              <span className="font-semibold text-[#0B192F] dark:text-white">
                Workflow:{" "}
              </span>
              {opp.currentWorkflow}
            </div>
            <div>
              <span className="font-semibold text-[#0B192F] dark:text-white">
                Zamp step:{" "}
              </span>
              {opp.proposedAutomatedStep}
            </div>
            <div className="flex items-start gap-1.5 rounded-xl bg-emerald-50/70 px-2.5 py-2 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <div>
                <span className="font-semibold">Controls kept: </span>
                {opp.humanControlsToPreserve.join("; ")}
              </div>
            </div>
            <div>
              <span className="font-semibold text-[#0B192F] dark:text-white">
                Timing:{" "}
              </span>
              {opp.timingTriggerSummary}
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Inference:{" "}
              </span>
              {opp.inferencePortion}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {opp.gates.map((g) => (
              <span
                key={g.gate}
                title={g.detail}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  g.passed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
                }`}
              >
                {g.passed ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {g.label}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

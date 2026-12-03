import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { formatReadableSourceLabel } from "@/lib/status";
import type {
  CompanyCandidate,
  PersistedSource,
  ResearchTrack,
  RunEventRecord,
  RunRecord,
} from "@/lib/types";

const TRACK_META: Array<{ track: ResearchTrack; title: string; subtitle: string }> = [
  {
    track: "workflow",
    title: "How the work gets done",
    subtitle: "Careers, Greenhouse/Lever, SOPs",
  },
  {
    track: "triggers",
    title: "What changed & who said it",
    subtitle: "Leadership, press, announcements",
  },
  {
    track: "existing_automation",
    title: "What's already automated",
    subtitle: "Engineering blogs, vendor rollouts",
  },
];

export function LiveRunView({
  run,
  events,
  sources,
  onDisambiguate,
}: {
  run: RunRecord;
  events: RunEventRecord[];
  sources: PersistedSource[];
  onDisambiguate: (candidate: CompanyCandidate) => Promise<void>;
}) {
  const [selectingDomain, setSelectingDomain] = useState<string | null>(null);

  async function handleSelect(cand: CompanyCandidate) {
    setSelectingDomain(cand.domain);
    try {
      await onDisambiguate(cand);
    } finally {
      setSelectingDomain(null);
    }
  }

  return (
    <div className="space-y-5">
      {run.status === "needs_disambiguation" && run.disambiguationCandidates.length > 0 && (
        <div className="rounded-3xl border border-amber-300 bg-white p-6 shadow-xs dark:border-amber-700/60 dark:bg-[#111B2E]">
          <h2 className="text-base font-bold text-[#0B192F] dark:text-white">
            Multiple matches for &ldquo;{run.companyInput}&rdquo;
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select the target domain to continue research.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {run.disambiguationCandidates.map((cand) => (
              <button
                key={cand.domain}
                type="button"
                disabled={selectingDomain !== null}
                onClick={() => handleSelect(cand)}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] p-4 text-left transition hover:border-[#0D7A6F] hover:bg-white disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#0A111F] dark:hover:border-teal-400 dark:hover:bg-[#162238]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0B192F] dark:text-white">
                      {cand.name}
                    </span>
                    <span className="rounded-full bg-[#E7F5F3] px-2.5 py-0.5 font-mono text-xs font-medium text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300">
                      {cand.domain}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {cand.description}
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#0D7A6F] dark:text-teal-400">
                  {selectingDomain === cand.domain ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Resuming...
                    </>
                  ) : (
                    <>Select {cand.domain} →</>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {TRACK_META.map((meta) => {
          const trackEvents = events.filter((e) => e.track === meta.track);
          const latestEvent = trackEvents[trackEvents.length - 1];
          const discoveredEvents = trackEvents.filter(
            (e) => e.eventType === "source_discovered"
          );
          const partialFailure = trackEvents.find(
            (e) => e.eventType === "track_partial_failure" || e.eventType === "track_failed"
          );
          const trackSources = sources.filter((s) => s.track === meta.track);

          return (
            <div
              key={meta.track}
              className="rounded-2xl border border-[#D8E1EC] bg-white p-5 shadow-[0_8px_24px_-16px_rgba(11,25,47,0.1)] dark:border-[#1E2D47] dark:bg-[#111B2E]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#0B192F] dark:text-white">
                    {meta.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {meta.subtitle}
                  </p>
                </div>
                {latestEvent?.status === "completed" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : latestEvent?.status === "warning" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
                ) : latestEvent?.status === "running" ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0D7A6F] dark:text-teal-400" />
                ) : (
                  <Clock className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />
                )}
              </div>

              {partialFailure && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-200">
                  {partialFailure.message}
                </div>
              )}

              <div className="mt-3 space-y-2">
                {trackSources.length > 0 ? (
                  trackSources.map((src) => (
                    <div
                      key={src.id}
                      className="rounded-xl border border-[#E3E8F0] bg-[#F5F8FC] px-3 py-2 text-xs dark:border-[#233350] dark:bg-[#0A111F]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#0D7A6F] hover:underline truncate dark:text-teal-300"
                        >
                          <span className="truncate">
                            {formatReadableSourceLabel(src.url, src.title, src.publisher)}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            src.isDuplicate
                              ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              : src.accessStatus === "captured"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                          }`}
                        >
                          {src.isDuplicate ? "Dup" : src.accessStatus}
                        </span>
                      </div>
                    </div>
                  ))
                ) : discoveredEvents.length > 0 ? (
                  discoveredEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-[#E3E8F0] bg-[#F5F8FC] px-3 py-2 text-xs text-slate-700 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-300"
                    >
                      {ev.message}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500">Waiting...</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-[#D8E1EC] bg-white p-4 dark:border-[#1E2D47] dark:bg-[#111B2E]">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Activity ({events.length})
        </h3>
        <ul className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto font-mono text-[11px]">
          {events.map((ev) => (
            <li key={ev.id} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
              <span className="shrink-0 text-slate-400 tabular-nums dark:text-slate-500">
                {new Date(ev.createdAt).toLocaleTimeString()}
              </span>
              <span className="shrink-0 rounded-md border border-[#E3E8F0] bg-[#F5F8FC] px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-400">
                {ev.stage}
              </span>
              <span>{ev.message}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

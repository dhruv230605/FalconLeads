"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  FileSearch,
  Globe,
  History,
  Layers,
  Loader2,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import type { ZampCapability, ZampSource } from "@config/zamp";
import { DraftEditorPanel } from "@/components/DraftEditorPanel";
import { EvidencePanel } from "@/components/EvidencePanel";
import { HoldDecisionPanel } from "@/components/HoldDecisionPanel";
import { LiveRunView } from "@/components/LiveRunView";
import { OpportunityComparison } from "@/components/OpportunityComparison";
import type {
  CompanyCandidate,
  EvaluatedOpportunity,
  LlmUsageRecord,
  PersistedContact,
  PersistedDraft,
  PersistedEvidenceItem,
  PersistedSource,
  PipelineStage,
  RepResolution,
  RunEventRecord,
  RunRecord,
  StageStatusSummary,
} from "@/lib/types";

export interface RunDetailPayload {
  run: RunRecord;
  events: RunEventRecord[];
  sources: PersistedSource[];
  evidenceItems: PersistedEvidenceItem[];
  zampSources: ZampSource[];
  zampCapabilities: ZampCapability[];
  opportunities: EvaluatedOpportunity[];
  contacts: PersistedContact[];
  drafts: PersistedDraft[];
  usage: LlmUsageRecord[];
  stageStatuses: StageStatusSummary[];
}

function roleTypeLabel(roleType: PersistedContact["roleType"]) {
  switch (roleType) {
    case "workflow_owner":
      return {
        text: "Workflow Owner",
        cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
      };
    case "executive_sponsor":
      return {
        text: "Executive Sponsor",
        cls: "bg-[#E7F5F3] text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300",
      };
    case "mismatched":
      return {
        text: "Mismatch",
        cls: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300",
      };
    default:
      return {
        text: "Unverified",
        cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
      };
  }
}

const COMPACT_STAGE_LABELS: Record<PipelineStage, string> = {
  verify_company: "Verify",
  research: "Research",
  compare_opportunities: "Opportunities",
  verify_contact: "Contact",
  draft_and_check: "Draft",
};

function CompactTimeline({
  stages,
  draftNeedsReview,
}: {
  stages: StageStatusSummary[];
  draftNeedsReview: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#D8E1EC] bg-white px-4 py-3 shadow-[0_8px_24px_-16px_rgba(11,25,47,0.1)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
      <ol className="flex flex-wrap items-center gap-2 sm:gap-1.5">
        {stages.map((s, idx) => {
          const effectiveStatus =
            s.stage === "draft_and_check" && draftNeedsReview && s.status === "completed"
              ? "warning"
              : s.status;

          const isRunning = effectiveStatus === "running";
          const isCompleted = effectiveStatus === "completed";
          const isWarning =
            effectiveStatus === "warning" ||
            effectiveStatus === "held" ||
            effectiveStatus === "needs_input";
          const isFailed = effectiveStatus === "failed";

          const label =
            s.stage === "draft_and_check" && draftNeedsReview
              ? "Draft needs review"
              : COMPACT_STAGE_LABELS[s.stage];

          return (
            <li key={s.stage} className="flex items-center gap-1.5">
              <div
                title={s.detail}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  isRunning
                    ? "bg-[#0D7A6F] text-white shadow-xs dark:bg-teal-500 dark:text-[#052023]"
                    : isCompleted
                      ? "border border-emerald-200/80 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : isWarning
                        ? "border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300"
                        : isFailed
                          ? "border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300"
                          : "border border-[#DCE3EE] bg-[#F5F8FC] text-slate-400 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-500"
                }`}
              >
                {isRunning ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : isCompleted ? (
                  <Check className="h-3 w-3" />
                ) : isWarning ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : isFailed ? (
                  <AlertCircle className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                <span className="font-mono text-[10px] opacity-75">{idx + 1}</span>
                <span>{label}</span>
              </div>
              {idx < stages.length - 1 && (
                <span className="hidden text-xs text-slate-300 sm:inline dark:text-slate-600">
                  →
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function RunWorkspace({ initialData }: { initialData: RunDetailPayload }) {
  const [data, setData] = useState<RunDetailPayload>(initialData);
  const [rightTab, setRightTab] = useState<"evidence" | "opportunities" | "trace">("evidence");
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [highlightedEvidenceIds, setHighlightedEvidenceIds] = useState<string[]>([]);
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);

  const isActive =
    data.run.status === "queued" ||
    data.run.status === "running" ||
    data.run.status === "resuming";

  const refreshRun = useCallback(async () => {
    const res = await fetch(`/api/runs/${data.run.id}`, { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as RunDetailPayload;
      setData(next);
    }
  }, [data.run.id]);

  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => {
      refreshRun().catch(() => {});
    }, 800);
    return () => clearInterval(timer);
  }, [isActive, refreshRun]);

  async function handleDisambiguate(candidate: CompanyCandidate) {
    await fetch(`/api/runs/${data.run.id}/disambiguate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(candidate),
    });
    await refreshRun();
  }

  async function handleResumeContact(contactInput: string) {
    await fetch(`/api/runs/${data.run.id}/resume-contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactInput }),
    });
    await refreshRun();
  }

  async function handleResolveHold(payload: Omit<RepResolution, "resolvedAt">) {
    await fetch(`/api/runs/${data.run.id}/resolve-hold`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await refreshRun();
  }

  async function handleSaveDraft(subject: string, body: string) {
    const res = await fetch(`/api/runs/${data.run.id}/draft`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, body }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to save draft.");
    }
    await refreshRun();
  }

  async function handleRecheckDraft() {
    const res = await fetch(`/api/runs/${data.run.id}/recheck`, {
      method: "POST",
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to re-check draft.");
    }
    await refreshRun();
  }

  async function handleMarkReviewed() {
    const res = await fetch(`/api/runs/${data.run.id}/review`, {
      method: "POST",
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to mark reviewed.");
    }
    await refreshRun();
  }

  function handleSelectClaim(claimId: string, evidenceIds: string[]) {
    setSelectedClaimId(claimId);
    setHighlightedEvidenceIds(evidenceIds);
    setRightTab("evidence");
  }

  const showLiveView = isActive || data.run.status === "needs_disambiguation";
  const selectedOpp =
    data.opportunities.find((o) => o.isSelected) ?? data.opportunities[0] ?? null;
  const primaryContact =
    data.contacts.find((c) => c.fitStatus === "fit" && c.recommended) ??
    data.contacts.find((c) => c.isRequestedContact) ??
    data.contacts[0] ??
    null;

  const latestDraft = data.drafts[0] ?? null;
  const draftNeedsReview =
    data.run.status === "completed" &&
    data.run.outcome === "ready" &&
    Boolean(latestDraft) &&
    !latestDraft.repReviewed &&
    latestDraft.verificationStatus !== "verified";

  const totalInputTokens = data.usage.reduce((sum, u) => sum + u.inputTokens, 0);
  const totalOutputTokens = data.usage.reduce((sum, u) => sum + u.outputTokens, 0);

  return (
    <div className="space-y-5">
      {/* Header Row with Distinct Research + Draft States */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/history"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DCE3EE] bg-white text-slate-600 transition hover:border-[#0D7A6F] hover:text-[#0D7A6F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300"
            aria-label="Back to history"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#0B192F] dark:text-white">
              {data.run.verifiedCompany?.name || data.run.companyInput}
            </h1>
            {data.run.verifiedCompany?.domain && (
              <span className="rounded-full border border-[#DCE3EE] bg-white px-2.5 py-0.5 font-mono text-xs text-slate-600 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300">
                {data.run.verifiedCompany.domain}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE3EE] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-300">
              {data.run.executionMode === "live" ? (
                <>
                  <Globe className="h-3 w-3 text-[#0D7A6F] dark:text-teal-400" /> Research
                </>
              ) : (
                <>
                  <History className="h-3 w-3 text-slate-500 dark:text-slate-400" /> Replay
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.run.status === "completed" && data.run.outcome === "ready" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/70 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Research complete
            </span>
          )}

          {data.run.outcome === "ready" && draftNeedsReview && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" /> Draft needs review
            </span>
          )}

          {data.run.outcome === "ready" && !draftNeedsReview && latestDraft?.repReviewed && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
              Reviewed
            </span>
          )}

          {data.run.outcome?.startsWith("held_") && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5" /> Held
            </span>
          )}

          {data.run.status === "failed" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/70 dark:text-rose-300">
              <AlertCircle className="h-3.5 w-3.5" /> Failed
            </span>
          )}
        </div>
      </div>

      {/* Compact Stage Progress Timeline */}
      <CompactTimeline stages={data.stageStatuses} draftNeedsReview={draftNeedsReview} />

      {showLiveView ? (
        <LiveRunView
          run={data.run}
          events={data.events}
          sources={data.sources}
          onDisambiguate={handleDisambiguate}
        />
      ) : (
        <>
          {/* Concise Summary Strip + On-Demand Full Reasoning */}
          <div className="rounded-3xl border border-[#D8E1EC] bg-white p-5 shadow-[0_8px_24px_-16px_rgba(11,25,47,0.1)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0D7A6F] dark:text-teal-400">
                  Recommendation
                </div>
                <div className="mt-1 text-sm font-bold text-[#0B192F] dark:text-white">
                  {selectedOpp ? selectedOpp.title : "No qualified workflow"}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {selectedOpp
                    ? selectedOpp.proposedAutomatedStep
                    : data.run.decisionSummary || "Insufficient workflow evidence."}
                </p>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0D7A6F] dark:text-teal-400">
                  Contact
                </div>
                {primaryContact ? (
                  <>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0B192F] dark:text-white">
                        {primaryContact.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          roleTypeLabel(primaryContact.roleType).cls
                        }`}
                      >
                        {roleTypeLabel(primaryContact.roleType).text}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {primaryContact.title}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    No verified contact confirmed yet.
                  </p>
                )}
              </div>

              <div className="flex flex-col justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0D7A6F] dark:text-teal-400">
                    Timing
                  </div>
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">
                    {selectedOpp?.timingTriggerSummary ||
                      "No active timing trigger established."}
                  </p>
                </div>

                {(primaryContact?.fitExplanation ||
                  data.run.whyWon ||
                  selectedOpp?.inferencePortion) && (
                  <button
                    type="button"
                    aria-expanded={reasoningOpen}
                    onClick={() => setReasoningOpen((v) => !v)}
                    className="inline-flex w-fit items-center gap-1 rounded-full border border-[#DCE3EE] bg-[#F5F8FC] px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-[#0D7A6F] hover:text-[#0D7A6F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300"
                  >
                    {reasoningOpen ? (
                      <>
                        Hide reasoning <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Full reasoning <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {reasoningOpen && (
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#EEF2F7] pt-4 text-xs md:grid-cols-3 dark:border-[#1A263D]">
                {data.run.whyWon && (
                  <div className="rounded-2xl bg-[#F5F8FC] p-3.5 dark:bg-[#0A111F]">
                    <div className="font-semibold text-[#0B192F] dark:text-white">
                      Why this play won
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                      {data.run.whyWon}
                    </p>
                    {data.run.runnerUpSummary && (
                      <p className="mt-2 leading-relaxed text-slate-500 dark:text-slate-400">
                        {data.run.runnerUpSummary}
                      </p>
                    )}
                  </div>
                )}

                {primaryContact?.fitExplanation && (
                  <div className="rounded-2xl bg-[#F5F8FC] p-3.5 dark:bg-[#0A111F]">
                    <div className="font-semibold text-[#0B192F] dark:text-white">
                      Contact verification
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                      {primaryContact.fitExplanation}
                    </p>
                  </div>
                )}

                {selectedOpp && (
                  <div className="rounded-2xl bg-[#F5F8FC] p-3.5 dark:bg-[#0A111F]">
                    <div className="font-semibold text-[#0B192F] dark:text-white">
                      Inference &amp; controls
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                      {selectedOpp.inferencePortion}
                    </p>
                    {selectedOpp.humanControlsToPreserve.length > 0 && (
                      <p className="mt-2 leading-relaxed text-emerald-700 dark:text-emerald-300">
                        Preserves: {selectedOpp.humanControlsToPreserve.join("; ")}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Main Workspace: Draft beside Sticky Evidence */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              {data.run.status === "failed" ? (
                <div className="rounded-3xl border border-rose-300 bg-white p-6 shadow-xs dark:border-rose-800/60 dark:bg-[#111B2E]">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div className="space-y-3">
                      <div>
                        <h2 className="text-base font-bold text-[#0B192F] dark:text-white">
                          Run failed
                        </h2>
                        <p className="mt-1 text-sm text-rose-800 dark:text-rose-300">
                          {data.run.errorMessage}
                        </p>
                      </div>
                      {data.run.actionableNextStep && (
                        <div className="rounded-2xl bg-[#F5F8FC] p-3.5 text-xs text-slate-800 dark:bg-[#0A111F] dark:text-slate-200">
                          {data.run.actionableNextStep}
                        </div>
                      )}
                      <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A6F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A645B] dark:bg-teal-500 dark:text-[#052023]"
                      >
                        Try again in Research
                      </Link>
                    </div>
                  </div>
                </div>
              ) : data.run.outcome === "ready" && data.drafts.length > 0 ? (
                <DraftEditorPanel
                  drafts={data.drafts}
                  selectedClaimId={selectedClaimId}
                  onSelectClaim={handleSelectClaim}
                  onSaveDraft={handleSaveDraft}
                  onRecheckDraft={handleRecheckDraft}
                  onMarkReviewed={handleMarkReviewed}
                />
              ) : (
                <HoldDecisionPanel
                  run={data.run}
                  selectedOpportunity={selectedOpp}
                  opportunities={data.opportunities}
                  evidenceItems={data.evidenceItems}
                  contacts={data.contacts}
                  onResumeContact={handleResumeContact}
                  onResolveHold={handleResolveHold}
                />
              )}
            </div>

            <div className="lg:col-span-5 lg:sticky lg:top-6">
              <div className="rounded-3xl border border-[#D8E1EC] bg-white p-5 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
                <div
                  role="tablist"
                  aria-label="Research details"
                  className="mb-4 flex flex-wrap gap-1.5 border-b border-[#EEF2F7] pb-3.5 dark:border-[#1A263D]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === "evidence"}
                    onClick={() => setRightTab("evidence")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
                      rightTab === "evidence"
                        ? "bg-[#0B192F] text-white dark:bg-teal-500 dark:text-[#052023]"
                        : "bg-[#F5F8FC] text-slate-600 hover:bg-slate-100 dark:bg-[#0A111F] dark:text-slate-300 dark:hover:bg-[#17243B]"
                    }`}
                  >
                    <FileSearch className="h-3.5 w-3.5" />
                    Evidence ({data.evidenceItems.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === "opportunities"}
                    onClick={() => setRightTab("opportunities")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
                      rightTab === "opportunities"
                        ? "bg-[#0B192F] text-white dark:bg-teal-500 dark:text-[#052023]"
                        : "bg-[#F5F8FC] text-slate-600 hover:bg-slate-100 dark:bg-[#0A111F] dark:text-slate-300 dark:hover:bg-[#17243B]"
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Plays ({data.opportunities.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={rightTab === "trace"}
                    onClick={() => setRightTab("trace")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] ${
                      rightTab === "trace"
                        ? "bg-[#0B192F] text-white dark:bg-teal-500 dark:text-[#052023]"
                        : "bg-[#F5F8FC] text-slate-600 hover:bg-slate-100 dark:bg-[#0A111F] dark:text-slate-300 dark:hover:bg-[#17243B]"
                    }`}
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Trace ({data.events.length})
                  </button>
                </div>

                <div
                  ref={rightScrollRef}
                  className="pr-0.5 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto"
                >
                  {rightTab === "evidence" && (
                    <EvidencePanel
                      evidenceItems={data.evidenceItems}
                      zampSources={data.zampSources}
                      sources={data.sources}
                      highlightedIds={highlightedEvidenceIds}
                      scrollContainerRef={rightScrollRef}
                    />
                  )}

                  {rightTab === "opportunities" && (
                    <OpportunityComparison
                      opportunities={data.opportunities}
                      whyWon={data.run.whyWon}
                      runnerUpSummary={data.run.runnerUpSummary}
                    />
                  )}

                  {rightTab === "trace" && (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] p-3 text-xs dark:border-[#233350] dark:bg-[#0A111F]">
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">LLM Calls</div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-[#0B192F] tabular-nums dark:text-white">
                            {data.usage.length}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Input</div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-[#0B192F] tabular-nums dark:text-white">
                            {totalInputTokens.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Output</div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-[#0B192F] tabular-nums dark:text-white">
                            {totalOutputTokens.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {data.contacts.length > 0 && (
                        <div className="space-y-2 rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] p-3.5 dark:border-[#233350] dark:bg-[#0A111F]">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B192F] dark:text-white">
                            <UserCheck className="h-3.5 w-3.5 text-[#0D7A6F] dark:text-teal-400" />
                            Contact checks
                          </div>
                          {data.contacts.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-xl border border-[#DCE3EE] bg-white p-2.5 text-xs dark:border-[#1E2D47] dark:bg-[#111B2E]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#0B192F] dark:text-white">
                                  {c.name} · {c.title}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    roleTypeLabel(c.roleType).cls
                                  }`}
                                >
                                  {roleTypeLabel(c.roleType).text}
                                </span>
                              </div>
                              <p className="mt-1 text-slate-600 dark:text-slate-300">
                                {c.fitExplanation}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] p-3.5 dark:border-[#233350] dark:bg-[#0A111F]">
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Events
                        </h4>
                        <ul className="mt-2 space-y-1.5 font-mono text-[11px]">
                          {data.events.map((ev) => (
                            <li
                              key={ev.id}
                              className="flex items-start gap-2 text-slate-700 dark:text-slate-300"
                            >
                              <span className="shrink-0 text-slate-400 tabular-nums dark:text-slate-500">
                                {new Date(ev.createdAt).toLocaleTimeString()}
                              </span>
                              <span className="shrink-0 rounded border border-[#DCE3EE] bg-white px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-[#1E2D47] dark:bg-[#111B2E] dark:text-slate-400">
                                {ev.stage}
                              </span>
                              <span>{ev.message}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

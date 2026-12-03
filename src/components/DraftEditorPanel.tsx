"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import type { PersistedDraft } from "@/lib/types";

export function DraftEditorPanel({
  drafts,
  selectedClaimId,
  onSelectClaim,
  onSaveDraft,
  onRecheckDraft,
  onMarkReviewed,
}: {
  drafts: PersistedDraft[];
  selectedClaimId: string | null;
  onSelectClaim: (claimId: string, evidenceIds: string[]) => void;
  onSaveDraft: (subject: string, body: string) => Promise<void>;
  onRecheckDraft: () => Promise<void>;
  onMarkReviewed: () => Promise<void>;
}) {
  const latest = drafts[0];
  const [viewingVersionIdx, setViewingVersionIdx] = useState(0);
  const activeDraft = drafts[viewingVersionIdx] ?? latest;

  const [subject, setSubject] = useState(latest?.subject ?? "");
  const [body, setBody] = useState(latest?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (latest) {
      setSubject(latest.subject);
      setBody(latest.body);
      setViewingVersionIdx(0);
    }
  }, [latest?.id, latest?.subject, latest?.body]);

  if (!latest) return null;

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;
  const wordCountInTarget = wordCount >= 70 && wordCount <= 120;
  const hasUnsavedChanges =
    subject.trim() !== latest.subject.trim() || body.trim() !== latest.body.trim();
  const hasStaleClaims =
    latest.verificationStatus === "stale" || latest.claims.some((c) => c.stale);

  async function handleSave() {
    if (!hasUnsavedChanges || saving) return;
    setSaving(true);
    setActionError(null);
    try {
      await onSaveDraft(subject, body);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRecheck() {
    if (rechecking) return;
    setRechecking(true);
    setActionError(null);
    try {
      if (hasUnsavedChanges) {
        await onSaveDraft(subject, body);
      }
      await onRecheckDraft();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to re-check draft.");
    } finally {
      setRechecking(false);
    }
  }

  async function handleReview() {
    if (reviewing) return;
    setReviewing(true);
    setActionError(null);
    try {
      if (hasUnsavedChanges) {
        await onSaveDraft(subject, body);
      }
      await onMarkReviewed();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to mark reviewed.");
    } finally {
      setReviewing(false);
    }
  }

  async function handleCopy() {
    const text = `Subject: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      {/* Draft Editor Card */}
      <div className="rounded-3xl border border-[#D8E1EC] bg-white p-5 sm:p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F7] pb-3.5 dark:border-[#1A263D]">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#0B192F] dark:text-white">
              Outreach draft
            </h2>
            <span className="rounded-full border border-[#DCE3EE] bg-[#F5F8FC] px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-300">
              v{activeDraft.version}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {drafts.length > 1 && (
              <select
                aria-label="Draft version"
                value={viewingVersionIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setViewingVersionIdx(idx);
                  const chosen = drafts[idx];
                  if (chosen) {
                    setSubject(chosen.subject);
                    setBody(chosen.body);
                  }
                }}
                className="rounded-full border border-[#DCE3EE] bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-200"
              >
                {drafts.map((d, idx) => (
                  <option key={d.id} value={idx}>
                    v{d.version} {idx === 0 ? "(Latest)" : ""}
                  </option>
                ))}
              </select>
            )}

            {latest.repReviewed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                <FileCheck2 className="h-3.5 w-3.5" />
                Reviewed
              </span>
            ) : hasStaleClaims ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Needs re-check
              </span>
            ) : latest.verificationStatus === "verified" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F5F3] px-2.5 py-1 text-xs font-semibold text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Draft needs review
              </span>
            )}
          </div>
        </div>

        {/* Claim Verification Banner */}
        <div
          className={`mt-3.5 rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
            hasStaleClaims || latest.verificationStatus !== "verified"
              ? "border-amber-200 bg-amber-50/75 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200"
              : "border-emerald-200/80 bg-emerald-50/60 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          }`}
        >
          {latest.verificationSummary}
        </div>

        {/* Editable Fields */}
        <div className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="draft-subject"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
            >
              Subject
            </label>
            <input
              id="draft-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DCE3EE] bg-[#F5F8FC] px-3.5 text-sm font-medium text-[#0B192F] transition focus:border-[#0D7A6F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/15 dark:border-[#233350] dark:bg-[#0A111F] dark:text-white dark:focus:border-teal-400 dark:focus:bg-[#0D1628]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="draft-body"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
              >
                Body
              </label>
              <span
                className={`font-mono text-[11px] font-medium tabular-nums ${
                  wordCountInTarget
                    ? "text-[#0D7A6F] dark:text-teal-400"
                    : "text-amber-700 dark:text-amber-400"
                }`}
              >
                {wordCount} words
              </span>
            </div>
            <textarea
              id="draft-body"
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] px-3.5 py-3 text-sm leading-relaxed text-[#0B192F] transition focus:border-[#0D7A6F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/15 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-100 dark:focus:border-teal-400 dark:focus:bg-[#0D1628]"
            />
          </div>
        </div>

        {actionError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200">
            {actionError}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF2F7] pt-4 dark:border-[#1A263D]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={!hasUnsavedChanges || saving}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3EE] bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-200 dark:hover:bg-[#17243B]"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save edits
            </button>

            <button
              type="button"
              onClick={handleRecheck}
              disabled={rechecking}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#0D7A6F]/30 bg-[#E7F5F3] px-3.5 py-1.5 text-xs font-semibold text-[#0D7A6F] transition hover:bg-[#d6efeb] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:border-teal-700/60 dark:bg-teal-950/70 dark:text-teal-300 dark:hover:bg-teal-900/70"
            >
              {rechecking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Re-check
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReview}
              disabled={reviewing || latest.repReviewed}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A6F] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0A645B] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:bg-teal-500 dark:text-[#052023] dark:hover:bg-teal-400"
            >
              {reviewing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5" />
              )}
              {latest.repReviewed ? "Reviewed" : "Mark reviewed"}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B192F] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:bg-white dark:text-[#0B192F] dark:hover:bg-slate-200"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal-300 dark:text-[#0D7A6F]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Clickable Cited Sentences */}
      <div className="rounded-3xl border border-[#D8E1EC] bg-white p-5 sm:p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0B192F] dark:text-white">
            <Sparkles className="h-4 w-4 text-[#0D7A6F] dark:text-teal-400" />
            Cited sentences
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click to highlight evidence
          </span>
        </div>

        <div className="space-y-2.5">
          {latest.claims.map((claim) => {
            const isSelected = selectedClaimId === claim.id;
            const passed =
              claim.codeCheckPassed && claim.llmCheckPassed !== false && !claim.stale;
            return (
              <button
                key={claim.id}
                type="button"
                onClick={() => onSelectClaim(claim.id, claim.evidenceIds)}
                className={`w-full rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
                  isSelected
                    ? "border-[#0D7A6F] bg-[#E7F5F3]/55 shadow-2xs dark:border-teal-400 dark:bg-teal-950/50"
                    : "border-[#DCE3EE] bg-[#F5F8FC] hover:border-[#0D7A6F]/50 hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:hover:border-teal-500/50 dark:hover:bg-[#162238]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        claim.claimTarget === "zamp"
                          ? "bg-[#E7F5F3] text-[#0D7A6F] dark:bg-teal-950/80 dark:text-teal-300"
                          : "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {claim.claimTarget}
                    </span>
                    {claim.evidenceIds.map((evId) => (
                      <span
                        key={evId}
                        className="rounded-md border border-[#DCE3EE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:border-[#233350] dark:bg-[#111B2E] dark:text-slate-200"
                      >
                        {evId}
                      </span>
                    ))}
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      claim.stale
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                        : passed
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
                    }`}
                  >
                    {claim.stale ? "Stale" : passed ? "Verified" : "Flagged"}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#0B192F] dark:text-slate-100">
                  &ldquo;{claim.sentenceText}&rdquo;
                </p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {claim.llmCheckNote || claim.codeCheckNote}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

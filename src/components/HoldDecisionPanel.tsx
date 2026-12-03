"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Scale,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type {
  EvaluatedOpportunity,
  PersistedContact,
  PersistedEvidenceItem,
  RepResolution,
  RunRecord,
} from "@/lib/types";

export type ResolveHoldPayload = Omit<RepResolution, "resolvedAt">;

export function HoldDecisionPanel({
  run,
  selectedOpportunity,
  opportunities,
  evidenceItems,
  contacts,
  onResumeContact,
  onResolveHold,
}: {
  run: RunRecord;
  selectedOpportunity: EvaluatedOpportunity | null;
  opportunities: EvaluatedOpportunity[];
  evidenceItems: PersistedEvidenceItem[];
  contacts: PersistedContact[];
  onResumeContact: (contactInput: string) => Promise<void>;
  onResolveHold: (payload: ResolveHoldPayload) => Promise<void>;
}) {
  const recommendedAlt = contacts.find((c) => !c.isRequestedContact && c.fitStatus === "fit");
  const mismatchedContact = contacts.find((c) => c.isRequestedContact && c.fitStatus !== "fit");

  const [newContactInput, setNewContactInput] = useState(
    recommendedAlt ? `${recommendedAlt.name}, ${recommendedAlt.title}` : ""
  );
  const [selectedOppId, setSelectedOppId] = useState<string>(
    selectedOpportunity?.id ?? opportunities[0]?.id ?? ""
  );
  const conflictingEvidence = evidenceItems.filter((e) => e.unresolvedConflict);
  const [preferredEvCode, setPreferredEvCode] = useState<string>(
    conflictingEvidence[0]?.code ?? "neutral"
  );
  const [note, setNote] = useState("");
  const [contactExtra, setContactExtra] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isExistingAuto = run.outcome === "held_existing_automation";
  const isConflict = run.outcome === "held_unresolved_conflict";
  const isContactMismatch = run.outcome === "held_contact_mismatch";
  const isInsufficient = run.outcome === "held_insufficient_evidence";

  async function handleContactResume(e: React.FormEvent) {
    e.preventDefault();
    if (!newContactInput.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onResumeContact(newContactInput.trim());
    } finally {
      setSubmitting(false);
    }
  }

  async function triggerHoldResolution(payload: ResolveHoldPayload) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onResolveHold(payload);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Hold Reason + Gates */}
      <div className="rounded-3xl border border-amber-300/80 bg-white p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-amber-700/60 dark:bg-[#111B2E]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              Outreach held
            </span>
            <h2 className="mt-1.5 text-base font-bold text-[#0B192F] dark:text-white">
              {isExistingAuto
                ? "Target already automated this step"
                : isConflict
                  ? "Unresolved conflict requires verification"
                  : isContactMismatch
                    ? "Requested contact mismatch"
                    : "Insufficient primary evidence"}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {run.decisionSummary}
            </p>
          </div>
        </div>

        {run.actionableNextStep && (
          <div className="mt-4 rounded-2xl border border-[#0D7A6F]/25 bg-[#E7F5F3]/70 p-4 dark:border-teal-800/60 dark:bg-teal-950/50">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0D7A6F] dark:text-teal-300">
              Recommended next step
            </div>
            <p className="mt-1 text-sm font-medium text-[#0B192F] dark:text-slate-100">
              {run.actionableNextStep}
            </p>
          </div>
        )}

        {selectedOpportunity && (
          <div className="mt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Eligibility checks ({selectedOpportunity.title})
            </h3>
            <ul className="mt-2.5 space-y-2">
              {selectedOpportunity.gates.map((gate) => (
                <li
                  key={gate.gate}
                  className={`flex items-start gap-2.5 rounded-2xl border p-3 text-xs ${
                    gate.passed
                      ? "border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/35"
                      : "border-rose-200 bg-rose-50/60 dark:border-rose-800/60 dark:bg-rose-950/45"
                  }`}
                >
                  {gate.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div>
                    <div className="font-semibold text-[#0B192F] dark:text-slate-100">
                      {gate.label}
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {gate.detail}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Actionable "Move Forward to Draft" Panel (Always Available for Every Held Case) */}
      {(isContactMismatch || mismatchedContact) && (
        <div className="rounded-3xl border border-[#D8E1EC] bg-white p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#0D7A6F] dark:text-teal-400" />
            <h3 className="text-sm font-bold text-[#0B192F] dark:text-white">
              Move forward to draft
            </h3>
          </div>

          {mismatchedContact && (
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" />
                {mismatchedContact.name} ({mismatchedContact.businessUnit})
              </div>
              <p className="mt-1">{mismatchedContact.fitExplanation}</p>
            </div>
          )}

          {recommendedAlt && (
            <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/35">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                    {recommendedAlt.roleType === "executive_sponsor"
                      ? "Executive Sponsor"
                      : "Workflow Owner"}
                  </span>
                  <div className="mt-1 text-sm font-semibold text-[#0B192F] dark:text-white">
                    {recommendedAlt.name} — {recommendedAlt.title}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {recommendedAlt.fitExplanation}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNewContactInput(`${recommendedAlt.name}, ${recommendedAlt.title}`)
                  }
                  className="rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-700/60 dark:bg-[#0A111F] dark:text-emerald-300 dark:hover:bg-[#17243B]"
                >
                  Use contact
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleContactResume} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newContactInput}
              onChange={(e) => setNewContactInput(e.target.value)}
              placeholder="Andrea Petersen, CFO"
              className="h-10 flex-1 rounded-full border border-[#DCE3EE] bg-[#F5F8FC] px-4 text-sm text-slate-900 focus:border-[#0D7A6F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/15 dark:border-[#233350] dark:bg-[#0A111F] dark:text-white dark:focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={!newContactInput.trim() || submitting}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#0D7A6F] px-5 text-xs font-semibold text-white transition hover:bg-[#0A645B] disabled:opacity-50 dark:bg-teal-500 dark:text-[#052023] dark:hover:bg-teal-400"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Resume &amp; draft <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-3 flex justify-end border-t border-[#EEF2F7] pt-3 dark:border-[#1A263D]">
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                triggerHoldResolution({
                  action: "override_and_draft",
                  selectedOpportunityId: selectedOppId || null,
                  preferredEvidenceCode: null,
                  contactOverride: run.contactInput || null,
                  note: "Draft as a warm referral/discovery note to this contact.",
                })
              }
              className="text-xs font-semibold text-slate-600 hover:text-[#0D7A6F] dark:text-slate-400 dark:hover:text-teal-300"
            >
              Skip check &amp; draft referral email →
            </button>
          </div>
        </div>
      )}

      {isConflict && (
        <div className="rounded-3xl border border-[#D8E1EC] bg-white p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#0D7A6F] dark:text-teal-400" />
            <h3 className="text-sm font-bold text-[#0B192F] dark:text-white">
              Resolve conflict &amp; generate draft
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Pick which source should govern the draft, or ask it neutrally as a discovery question.
          </p>

          <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Conflict resolution">
            {conflictingEvidence.map((ev) => (
              <label
                key={ev.code}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-xs transition ${
                  preferredEvCode === ev.code
                    ? "border-[#0D7A6F] bg-[#E7F5F3]/60 dark:border-teal-400 dark:bg-teal-950/50"
                    : "border-[#DCE3EE] bg-[#F5F8FC] hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:hover:bg-[#162238]"
                }`}
              >
                <input
                  type="radio"
                  name="preferred-evidence"
                  value={ev.code}
                  checked={preferredEvCode === ev.code}
                  onChange={() => setPreferredEvCode(ev.code)}
                  className="mt-0.5 text-[#0D7A6F]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#0B192F] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white dark:bg-teal-500 dark:text-[#052023]">
                      {ev.code}
                    </span>
                    <span className="font-semibold text-[#0B192F] dark:text-white">
                      {ev.publisher}
                    </span>
                    {ev.publishedDate && (
                      <span className="font-mono text-[10px] text-slate-400">
                        {ev.publishedDate}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">{ev.supportedFact}</p>
                </div>
              </label>
            ))}

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-xs transition ${
                preferredEvCode === "neutral"
                  ? "border-[#0D7A6F] bg-[#E7F5F3]/60 dark:border-teal-400 dark:bg-teal-950/50"
                  : "border-[#DCE3EE] bg-[#F5F8FC] hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:hover:bg-[#162238]"
              }`}
            >
              <input
                type="radio"
                name="preferred-evidence"
                value="neutral"
                checked={preferredEvCode === "neutral"}
                onChange={() => setPreferredEvCode("neutral")}
                className="mt-0.5 text-[#0D7A6F]"
              />
              <div>
                <div className="font-semibold text-[#0B192F] dark:text-white">
                  Keep neutral — frame as a discovery question
                </div>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Skip asserting either side and ask the prospect how much remains manual.
                </p>
              </div>
            </label>
          </div>

          <div className="mt-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note (e.g. Verified with buyer that NA matching is still manual)"
              className="h-10 w-full rounded-xl border border-[#DCE3EE] bg-[#F5F8FC] px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A6F] focus:bg-white focus:outline-none dark:border-[#233350] dark:bg-[#0A111F] dark:text-white"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                triggerHoldResolution({
                  action: preferredEvCode === "neutral" ? "override_and_draft" : "resolve_conflict",
                  selectedOpportunityId: selectedOppId || null,
                  preferredEvidenceCode: preferredEvCode === "neutral" ? null : preferredEvCode,
                  contactOverride: null,
                  note,
                })
              }
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0D7A6F] px-5 text-xs font-semibold text-white transition hover:bg-[#0A645B] disabled:opacity-50 dark:bg-teal-500 dark:text-[#052023] dark:hover:bg-teal-400"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Resolve &amp; generate draft <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {(isExistingAuto || isInsufficient) && (
        <div className="rounded-3xl border border-[#D8E1EC] bg-white p-6 shadow-[0_12px_36px_-18px_rgba(11,25,47,0.12)] dark:border-[#1E2D47] dark:bg-[#111B2E]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0D7A6F] dark:text-teal-400" />
            <h3 className="text-sm font-bold text-[#0B192F] dark:text-white">
              Move forward to draft
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {isExistingAuto
              ? "Target a narrower unautomated gap, add context from your account notes, or skip the hold to draft a discovery email."
              : "Add missing workflow/company context below or skip the evidence gate to draft an exploratory email."}
          </p>

          {opportunities.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Select play to draft
              </div>
              {opportunities.map((opp) => (
                <label
                  key={opp.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-xs transition ${
                    selectedOppId === opp.id
                      ? "border-[#0D7A6F] bg-[#E7F5F3]/60 dark:border-teal-400 dark:bg-teal-950/50"
                      : "border-[#DCE3EE] bg-[#F5F8FC] hover:bg-white dark:border-[#233350] dark:bg-[#0A111F] dark:hover:bg-[#162238]"
                  }`}
                >
                  <input
                    type="radio"
                    name="narrow-opp"
                    value={opp.id}
                    checked={selectedOppId === opp.id}
                    onChange={() => setSelectedOppId(opp.id)}
                    className="mt-0.5 text-[#0D7A6F]"
                  />
                  <div>
                    <div className="font-semibold text-[#0B192F] dark:text-white">
                      {opp.title}
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      {opp.proposedAutomatedStep}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-2.5">
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isExistingAuto
                  ? "Describe narrower gap (e.g. Post-DocAI detention & lumper dispute packets are still compiled manually)"
                  : "Add workflow or trigger context (e.g. AP team manually reviews 400 vendor W-9 packets/month in NetSuite)"
              }
              className="w-full rounded-2xl border border-[#DCE3EE] bg-[#F5F8FC] px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A6F] focus:bg-white focus:outline-none dark:border-[#233350] dark:bg-[#0A111F] dark:text-white"
            />

            {isInsufficient && (
              <input
                type="text"
                value={contactExtra}
                onChange={(e) => setContactExtra(e.target.value)}
                placeholder="Optional target contact (e.g. Controller or VP Finance)"
                className="h-10 w-full rounded-xl border border-[#DCE3EE] bg-[#F5F8FC] px-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A6F] focus:bg-white focus:outline-none dark:border-[#233350] dark:bg-[#0A111F] dark:text-white"
              />
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={submitting || (!note.trim() && isInsufficient)}
              onClick={() =>
                triggerHoldResolution({
                  action: isExistingAuto ? "narrow_scope" : "add_context",
                  selectedOpportunityId: selectedOppId || null,
                  preferredEvidenceCode: null,
                  contactOverride: contactExtra.trim() || null,
                  note,
                })
              }
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0D7A6F] px-5 text-xs font-semibold text-white transition hover:bg-[#0A645B] disabled:opacity-45 dark:bg-teal-500 dark:text-[#052023] dark:hover:bg-teal-400"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {isExistingAuto ? "Proceed with narrower scope" : "Add info & generate draft"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                triggerHoldResolution({
                  action: "override_and_draft",
                  selectedOpportunityId: selectedOppId || null,
                  preferredEvidenceCode: null,
                  contactOverride: contactExtra.trim() || null,
                  note: note.trim(),
                })
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DCE3EE] bg-white px-4 text-xs font-semibold text-slate-700 transition hover:border-[#0D7A6F] hover:text-[#0D7A6F] disabled:opacity-45 dark:border-[#233350] dark:bg-[#0A111F] dark:text-slate-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
            >
              Skip hold &amp; draft discovery email
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

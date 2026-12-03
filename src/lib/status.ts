import type { PersistedDraft, RunOutcome, RunStatus } from "@/lib/types";

export interface UnifiedRunBadge {
  kind: "running" | "needs_choice" | "ready" | "draft_needs_review" | "reviewed" | "held" | "failed";
  label: string;
}

export function getUnifiedRunBadge(params: {
  status: RunStatus;
  outcome: RunOutcome | null;
  draftVerificationStatus?: PersistedDraft["verificationStatus"] | null;
  repReviewed?: boolean;
}): UnifiedRunBadge {
  if (
    params.status === "queued" ||
    params.status === "running" ||
    params.status === "resuming"
  ) {
    return { kind: "running", label: "Running" };
  }
  if (params.status === "needs_disambiguation") {
    return { kind: "needs_choice", label: "Needs choice" };
  }
  if (params.outcome === "ready") {
    if (params.repReviewed) {
      return { kind: "reviewed", label: "Reviewed" };
    }
    if (
      params.draftVerificationStatus &&
      params.draftVerificationStatus !== "verified"
    ) {
      return { kind: "draft_needs_review", label: "Draft needs review" };
    }
    return { kind: "ready", label: "Ready" };
  }
  if (params.outcome?.startsWith("held_")) {
    const reason = params.outcome
      .replace("held_", "")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return { kind: "held", label: `Held · ${reason}` };
  }
  return { kind: "failed", label: "Failed" };
}

export function formatReadableSourceLabel(
  rawUrl: string,
  title: string,
  publisher?: string
): string {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, "");
    const cleanTitle = title.replace(/\s+/g, " ").trim();
    const shortTitle =
      cleanTitle.length > 48 ? `${cleanTitle.slice(0, 45).trim()}…` : cleanTitle;
    if (shortTitle && shortTitle.toLowerCase() !== host) {
      return `${host} · ${shortTitle}`;
    }
    if (publisher) {
      return `${host} · ${publisher}`;
    }
    return host;
  } catch {
    return publisher || title || rawUrl;
  }
}

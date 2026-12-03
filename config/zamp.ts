export interface ZampSource {
  id: string;
  title: string;
  url: string;
  category: "overview" | "case_study" | "workflow_guide" | "engineering";
  publishedNote: string;
  approvedSummary: string;
}

export interface ZampCapability {
  id: string;
  name: string;
  businessFunction:
    | "Business Operations"
    | "Finance & Accounting"
    | "Procurement & Supply Chain"
    | "Customer Operations"
    | "Sales & Commercial Operations";
  summary: string;
  typicalStepsAutomated: string[];
  humanControlsPreserved: string[];
  supportedBySourceIds: string[];
  /** Keywords used for deterministic capability matching in tests and fallback checks */
  workflowKeywords: string[];
}

export interface ZampCaseStudyOutcome {
  id: string;
  title: string;
  customerDescriptor: string;
  scope: string[];
  approvedClaimText: string;
  doNotOverclaim: string;
  sourceId: string;
}

export interface ZampSellerProfile {
  version: string;
  updatedAt: string;
  sellerName: string;
  positioning: string;
  sources: ZampSource[];
  capabilities: ZampCapability[];
  caseStudyOutcomes: ZampCaseStudyOutcome[];
  guardrails: string[];
}

export const ZAMP_SELLER_PROFILE: ZampSellerProfile = {
  version: "1.0.0",
  updatedAt: "2026-12-03",
  sellerName: "Zamp AI",
  positioning:
    "Digital workforce of AI employees for recurring back-office and commercial operations across business operations, finance and accounting, procurement and supply chain, customer operations, and sales and commercial operations.",
  sources: [
    {
      id: "ZAMP-SRC-01",
      title: "Zamp AI — Digital Workforce for Enterprise Operations",
      url: "https://www.zamp.ai/",
      category: "overview",
      publishedNote: "Public product overview",
      approvedSummary:
        "Zamp deploys a digital workforce of autonomous AI employees for recurring work across business operations, finance and accounting, procurement and supply chain, customer operations, and sales and commercial operations, integrating with enterprise systems and keeping audit trails and human escalation.",
    },
    {
      id: "ZAMP-SRC-02",
      title: "Zamp Case Studies",
      url: "https://www.zamp.ai/case-studies",
      category: "case_study",
      publishedNote: "Public case studies index",
      approvedSummary:
        "Published enterprise deployments include cash application, OPEX reclassification, sub-ledgering, and chargeback operations.",
    },
    {
      id: "ZAMP-SRC-03",
      title: "Fortune 500 FinTech Accounting Monthly Close Case Study",
      url: "https://www.zamp.ai/case-studies/fortune-500-fintech-accounting-monthly-close",
      category: "case_study",
      publishedNote: "Public case study",
      approvedSummary:
        "A Fortune 500 FinTech deployed four AI employees across its monthly close workflows covering AR cash application, OPEX reclassification, sub-ledgering, and chargebacks.",
    },
    {
      id: "ZAMP-SRC-04",
      title: "AI Agents Automate Invoice Processing",
      url: "https://www.zamp.ai/blogs/ai-agents-automate-invoice-processing",
      category: "workflow_guide",
      publishedNote: "Public workflow guide",
      approvedSummary:
        "Covers end-to-end invoice processing with Agent Operating Procedures (AOPs): intake and triage, line-item and tax extraction, validation against purchase orders and receipts, exception investigation and routing with source context, ERP posting, and audit evidence.",
    },
    {
      id: "ZAMP-SRC-05",
      title: "Why Vendor Onboarding Takes 6 Weeks and How to Fix It",
      url: "https://www.zamp.ai/blogs/why-vendor-onboarding-takes-6-weeks-and-how-d-fix-it",
      category: "workflow_guide",
      publishedNote: "Public workflow guide",
      approvedSummary:
        "Details vendor onboarding bottlenecks—collecting W-9, tax, and compliance documents, running cross-field validation and duplicate checks, preparing approval packets, and chasing missing items—so teams only review flagged exceptions.",
    },
    {
      id: "ZAMP-SRC-06",
      title: "Agent Harness for Enterprise Operations",
      url: "https://www.zamp.ai/blogs/agent-harness-enterprise-operations",
      category: "engineering",
      publishedNote: "Public engineering write-up",
      approvedSummary:
        "Explains Zamp's Agent Harness and AOPs: assembling only the relevant rules, approval matrices, and tolerances per transaction, enforcing approval checkpoints, preserving audit trails, and escalating ambiguous or high-risk cases to humans.",
    },
  ],
  capabilities: [
    {
      id: "vendor-onboarding-verification-packets",
      name: "Vendor Intake & Verification Packet Preparation",
      businessFunction: "Procurement & Supply Chain",
      summary:
        "Collects vendor onboarding packets (W-9, tax, compliance docs), cross-checks fields against existing vendor master records for duplicates/inconsistencies, prepares approval packets, and routes exceptions while leaving final bank/payment sign-off to humans.",
      typicalStepsAutomated: [
        "Intake and completeness check of vendor onboarding forms and tax/compliance attachments",
        "Cross-field consistency checks and duplicate vendor detection prior to ERP entry",
        "Assembling structured verification packets and routing missing-item follow-ups or exceptions",
      ],
      humanControlsPreserved: [
        "Independent Treasury callback / bank account verification before any payment release",
        "Final vendor master approval checkpoint and segregation-of-duties sign-off",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-05", "ZAMP-SRC-06"],
      workflowKeywords: [
        "vendor master",
        "vendor onboarding",
        "w-9",
        "tax",
        "verification packet",
        "bank verification",
        "treasury",
        "supplier",
      ],
    },
    {
      id: "invoice-processing-matching",
      name: "Invoice Intake, Matching & Exception Routing",
      businessFunction: "Finance & Accounting",
      summary:
        "Monitors invoice intake channels, extracts line items and tax details, matches against purchase orders and receipts, routes out-of-tolerance exceptions with source context, and prepares ERP-ready postings.",
      typicalStepsAutomated: [
        "Invoice intake, deduplication, and line-item/tax extraction",
        "2-way and 3-way matching against POs and receipts",
        "Assembling exception context for AP approvers with full audit trail",
      ],
      humanControlsPreserved: [
        "Out-of-tolerance variance approval by AP Manager or budget owner",
        "Payment release authorization",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-04", "ZAMP-SRC-06"],
      workflowKeywords: [
        "invoice",
        "accounts payable",
        "ap",
        "3-way match",
        "purchase order",
        "po",
        "erp",
        "freight audit",
      ],
    },
    {
      id: "cash-application-reconciliation",
      name: "Cash Application, Reclassification & Sub-Ledgering",
      businessFunction: "Finance & Accounting",
      summary:
        "Automates recurring close and reconciliation tasks including AR cash application, OPEX reclassification, and sub-ledger reconciliation with auditable escalation rules.",
      typicalStepsAutomated: [
        "Matching incoming remittance advice to open AR items",
        "Flagging and preparing OPEX reclassification and sub-ledger entries",
        "Escalating unmatched items with transaction context",
      ],
      humanControlsPreserved: [
        "Controller/accounting sign-off on journal entries and close adjustments",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-02", "ZAMP-SRC-03", "ZAMP-SRC-06"],
      workflowKeywords: [
        "cash application",
        "reclassification",
        "sub-ledger",
        "monthly close",
        "reconciliation",
        "ar",
      ],
    },
    {
      id: "chargeback-dispute-evidence",
      name: "Chargeback & Dispute Evidence Assembly",
      businessFunction: "Customer Operations",
      summary:
        "Gathers transaction logs, fulfillment proofs, and policy rules into structured chargeback or dispute evidence packets and routes edge cases for human decision.",
      typicalStepsAutomated: [
        "Collecting cross-system dispute evidence (order, delivery, communication records)",
        "Validating claim completeness against reason-code checklists",
        "Preparing response packets and escalating high-value or ambiguous disputes",
      ],
      humanControlsPreserved: [
        "Final write-off or high-value dispute submission approval",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-02", "ZAMP-SRC-03", "ZAMP-SRC-06"],
      workflowKeywords: [
        "chargeback",
        "dispute",
        "evidence",
        "claim",
        "deduction",
        "billing dispute",
      ],
    },
    {
      id: "procurement-po-compliance",
      name: "Procurement Request Triage & PO Compliance",
      businessFunction: "Procurement & Supply Chain",
      summary:
        "Reviews incoming purchase requests against vendor status, contract terms, and approval matrices before preparing verified purchase orders.",
      typicalStepsAutomated: [
        "Intake and completeness checks on purchase requisitions",
        "Policy, threshold, and approved-vendor verification",
        "Routing non-standard terms for legal or procurement review",
      ],
      humanControlsPreserved: [
        "Budget-owner spend approval and legal contract sign-off",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-05", "ZAMP-SRC-06"],
      workflowKeywords: [
        "procurement",
        "requisition",
        "purchase request",
        "contract",
        "sourcing",
      ],
    },
    {
      id: "customer-ops-case-triage",
      name: "Customer Operations Document & Exception Triage",
      businessFunction: "Customer Operations",
      summary:
        "Triages recurring back-office customer requests, verifies attached documentation across systems, and prepares resolution packets for human escalation.",
      typicalStepsAutomated: [
        "Case intake classification and required document checks",
        "Cross-system status lookup and discrepancy flagging",
        "Escalating complex cases with a complete evidence summary",
      ],
      humanControlsPreserved: [
        "Customer-facing policy exceptions and credit approvals",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-06"],
      workflowKeywords: [
        "customer operations",
        "onboarding",
        "ticket triage",
        "case review",
        "back-office",
      ],
    },
    {
      id: "commercial-ops-order-hygiene",
      name: "Sales & Commercial Operations Order-to-Cash Hygiene",
      businessFunction: "Sales & Commercial Operations",
      summary:
        "Reconciles closed deal order packets between CRM, billing, and contract terms, flagging missing approvals or mismatched terms before invoicing.",
      typicalStepsAutomated: [
        "Post-signature order form vs. CRM record validation",
        "Billing schedule and approval-matrix checks",
        "Routing deal-desk discrepancies for review",
      ],
      humanControlsPreserved: [
        "Deal-desk pricing exception and revenue recognition approval",
      ],
      supportedBySourceIds: ["ZAMP-SRC-01", "ZAMP-SRC-06"],
      workflowKeywords: [
        "sales operations",
        "commercial operations",
        "deal desk",
        "order-to-cash",
        "crm",
        "billing",
      ],
    },
  ],
  caseStudyOutcomes: [
    {
      id: "ZAMP-CS-01",
      title: "Fortune 500 FinTech Accounting Monthly Close",
      customerDescriptor: "A Fortune 500 FinTech",
      scope: [
        "AR cash application",
        "OPEX reclassification",
        "Sub-ledgering",
        "Chargebacks",
      ],
      approvedClaimText:
        "In a published deployment, a Fortune 500 FinTech uses four Zamp AI employees across monthly close workflows including AR cash application, OPEX reclassification, sub-ledgering, and chargebacks.",
      doNotOverclaim:
        "Do not invent unstated ROI percentages, headcount reductions, ERP names not listed in the case study, or extrapolate FinTech close results as guaranteed metrics for unrelated workflows.",
      sourceId: "ZAMP-SRC-03",
    },
  ],
  guardrails: [
    "Keep product capabilities (workflow guides & agent harness) strictly distinct from published case study outcomes.",
    "Only cite customer outcomes, metrics, or integrations explicitly documented in ZAMP-SRC-01..ZAMP-SRC-06.",
    "Always preserve critical human approval checkpoints (e.g., independent bank verification, out-of-tolerance approvals, segregation of duties).",
    "Phrase plausible but unverified target company pain points as discovery questions, never as asserted facts.",
  ],
};

export function getCapabilityById(id: string): ZampCapability | undefined {
  return ZAMP_SELLER_PROFILE.capabilities.find((cap) => cap.id === id);
}

export function getZampSourceById(id: string): ZampSource | undefined {
  return ZAMP_SELLER_PROFILE.sources.find((src) => src.id === id);
}

export function formatZampProfileForPrompt(): string {
  const caps = ZAMP_SELLER_PROFILE.capabilities
    .map(
      (c) =>
        `- [${c.id}] ${c.name} (${c.businessFunction}): ${c.summary} | Human controls preserved: ${c.humanControlsPreserved.join("; ")} | Sources: ${c.supportedBySourceIds.join(", ")}`
    )
    .join("\n");

  const outcomes = ZAMP_SELLER_PROFILE.caseStudyOutcomes
    .map(
      (o) =>
        `- [${o.id} | ${o.sourceId}] ${o.approvedClaimText} (Guardrail: ${o.doNotOverclaim})`
    )
    .join("\n");

  const sources = ZAMP_SELLER_PROFILE.sources
    .map((s) => `- [${s.id}] ${s.title} (${s.url}): ${s.approvedSummary}`)
    .join("\n");

  return [
    `ZAMP SELLER PROFILE v${ZAMP_SELLER_PROFILE.version}`,
    `Positioning: ${ZAMP_SELLER_PROFILE.positioning}`,
    `\nCapabilities (Product / Workflow Guides):`,
    caps,
    `\nPublished Case Study Outcomes (Keep distinct from product capabilities):`,
    outcomes,
    `\nApproved Zamp Public Sources:`,
    sources,
    `\nGuardrails:\n${ZAMP_SELLER_PROFILE.guardrails.map((g) => `- ${g}`).join("\n")}`,
  ].join("\n");
}

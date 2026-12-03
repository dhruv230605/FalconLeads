import type {
  CandidateOpportunityInput,
  GeneratedDraftPayload,
  PersistedEvidenceItem,
  RawEvidenceInput,
  RawSourceInput,
  RepResolution,
  VerifiedCompany,
  VerifiedContactInput,
} from "@/lib/types";

export interface ReplayFixtureBundle {
  key: string;
  label: string;
  snapshotDate: string;
  companyMatches: (companyInput: string) => boolean;
  disambiguationCandidates?: Array<{
    name: string;
    domain: string;
    description: string;
    officialUrl: string;
    confidenceNote: string;
  }>;
  verifiedCompany: VerifiedCompany;
  sources: RawSourceInput[];
  evidence: RawEvidenceInput[];
  opportunities: CandidateOpportunityInput[];
  resolveContacts: (
    requestedContact: string | null,
    selectedCompanyDomain: string
  ) => VerifiedContactInput[];
  draftForContact: (
    contact: VerifiedContactInput,
    opportunity: CandidateOpportunityInput,
    repResolution?: RepResolution | null,
    evidenceItems?: PersistedEvidenceItem[]
  ) => GeneratedDraftPayload;
}

const GREENHOUSE_VENDOR_MASTER_TEXT = `
ON.energy — Vendor Master Analyst (Corporate Finance / Accounts Payable)
Location: Houston, TX / Hybrid
Reporting to: Accounts Payable Manager

About ON.energy:
ON.energy develops, owns, and operates utility-scale battery energy storage systems (BESS) and grid-safe large-load power infrastructure for AI data centers and industrial customers across the Americas.

Role Overview:
As Vendor Master Analyst, you will own the end-to-end vendor setup, onboarding, and maintenance lifecycle across Corporate/Professional Fees, IPP/Operations, and Mission Critical business units spanning QuickBooks, NetSuite, and Procore. This role sits inside Accounts Payable but separate from invoice posting and payment execution to preserve segregation of duties.

Key Responsibilities:
- Collect and validate vendor onboarding packets, including W-9 / W-8 tax forms, entity registration, insurance certificates, and compliance documentation.
- Perform duplicate vendor checks and cross-reference legal names, TINs, and remittance addresses across NetSuite, QuickBooks, and Procore before creating or updating vendor master records.
- Prepare complete vendor verification packets and route missing documents or field discrepancies back to business requestors and suppliers for resolution.
- Coordinate mandatory handoff to Treasury for independent bank account and ACH/wire callback verification before any vendor is activated for payment.
- Maintain audit-ready vendor change logs and support monthly close and external audit inquiries.
`;

const TEAM_PAGE_TEXT = `
ON.energy Leadership Team
Andrea Petersen — Chief Financial Officer (CFO)
Andrea Petersen serves as Chief Financial Officer at ON.energy, overseeing corporate finance, financial reporting, treasury, and trade finance. She leads financial infrastructure readiness and capital operations to support ON.energy's gigawatt-scale battery storage and AI power infrastructure buildout.
David Hernandez — Chief Executive Officer
Alan Cooper — Chief Commercial Officer
`;

const NEWS_RELEASE_TEXT = `
ON.energy Expands Grid-Scale Battery Storage and AI Data Center Power Platform (2026-02-11)
ON.energy announced continued expansion of its gigawatt-scale power infrastructure pipeline across North America, onboarding dozens of engineering, EPC, and equipment suppliers across mission-critical and IPP operating entities while scaling NetSuite and Procore financial controls.
`;

const ERP_AUTOMATION_CHECK_TEXT = `
ON.energy Engineering & Systems Careers Note (2026-01-19)
Finance systems initiatives focus on NetSuite ERP consolidation across entities and Procore project cost tracking. Vendor onboarding document review and pre-Treasury packet preparation remain manual analyst workflows in Accounts Payable.
`;

export const ON_ENERGY_FIXTURE: ReplayFixtureBundle = {
  key: "on-energy",
  label: "ON.energy (Vendor Master + Executive Sponsor / Wrong Owner)",
  snapshotDate: "2026-03-18",
  companyMatches: (input) => {
    const norm = input.trim().toLowerCase();
    return norm.includes("on.energy") || norm.includes("onenergy") || norm === "on energy";
  },
  verifiedCompany: {
    name: "ON.energy",
    domain: "on.energy",
    officialUrl: "https://www.on.energy/",
    industry: "Grid-Scale Battery Storage & AI Power Infrastructure",
    summary:
      "Develops and operates utility-scale battery energy storage systems and large-load power infrastructure across the Americas.",
    verificationSourceUrl: "https://www.on.energy/team",
  },
  sources: [
    {
      code: "SRC-1",
      track: "workflow",
      url: "https://job-boards.greenhouse.io/onenergy/jobs/4465300009",
      title: "Vendor Master Analyst — ON.energy",
      publisher: "Greenhouse (ON.energy Official Careers)",
      publishedDate: "2026-03-04",
      accessStatus: "captured",
      accessNote: null,
      capturedText: GREENHOUSE_VENDOR_MASTER_TEXT,
      snippet:
        "Collect and validate vendor onboarding packets... coordinate mandatory handoff to Treasury for independent bank account verification.",
      isOfficial: true,
    },
    {
      code: "SRC-2",
      track: "workflow",
      url: "https://job-boards.greenhouse.io/onenergy/jobs/4465300009?utm_source=indeed&ref=aggregator",
      title: "Vendor Master Analyst — ON.energy (Syndicated Copy)",
      publisher: "Job Aggregator Mirror",
      publishedDate: "2026-03-05",
      accessStatus: "captured",
      accessNote: "Duplicate canonical URL / identical job description text.",
      capturedText: GREENHOUSE_VENDOR_MASTER_TEXT,
      snippet: "Collect and validate vendor onboarding packets...",
      isOfficial: false,
    },
    {
      code: "SRC-3",
      track: "triggers",
      url: "https://www.on.energy/team",
      title: "Leadership Team — ON.energy",
      publisher: "ON.energy Official Website",
      publishedDate: "2026-03-01",
      accessStatus: "captured",
      accessNote: null,
      capturedText: TEAM_PAGE_TEXT,
      snippet:
        "Andrea Petersen — Chief Financial Officer (CFO), overseeing corporate finance, financial reporting, treasury, and trade finance.",
      isOfficial: true,
    },
    {
      code: "SRC-4",
      track: "triggers",
      url: "https://www.on.energy/news/gigawatt-scale-ai-power-expansion",
      title: "ON.energy Expands Grid-Scale Battery Storage and AI Power Platform",
      publisher: "ON.energy Newsroom",
      publishedDate: "2026-02-11",
      accessStatus: "captured",
      accessNote: null,
      capturedText: NEWS_RELEASE_TEXT,
      snippet:
        "Onboarding dozens of engineering, EPC, and equipment suppliers while scaling NetSuite and Procore financial controls.",
      isOfficial: true,
    },
    {
      code: "SRC-5",
      track: "triggers",
      url: "https://www.linkedin.com/search/results/people/?keywords=Accounts+Payable+Manager+ON.energy",
      title: "LinkedIn People Search: Accounts Payable Manager at ON.energy",
      publisher: "LinkedIn",
      publishedDate: null,
      accessStatus: "blocked",
      accessNote:
        "HTTP 999 / Auth wall prevented reading full profile; AP Manager's full name cannot be confirmed from public primary material.",
      capturedText: null,
      snippet: "Search snippet mentions Accounts Payable Manager role at ON.energy (name gated behind login).",
      isOfficial: false,
    },
    {
      code: "SRC-6",
      track: "existing_automation",
      url: "https://www.on.energy/careers/finance-systems-netsuite",
      title: "Finance Systems & NetSuite Consolidation Note",
      publisher: "ON.energy Official Website",
      publishedDate: "2026-01-19",
      accessStatus: "captured",
      accessNote: null,
      capturedText: ERP_AUTOMATION_CHECK_TEXT,
      snippet:
        "Vendor onboarding document review and pre-Treasury packet preparation remain manual analyst workflows in Accounts Payable.",
      isOfficial: true,
    },
  ],
  evidence: [
    {
      code: "EV-1",
      sourceCode: "SRC-1",
      track: "workflow",
      epistemicType: "fact",
      excerpt:
        "Collect and validate vendor onboarding packets, including W-9 / W-8 tax forms, entity registration, insurance certificates, and compliance documentation.",
      supportedFact:
        "ON.energy's Vendor Master Analyst manually collects and validates W-9/W-8 tax forms, entity registration, and insurance/compliance docs during onboarding.",
      topicKey: "onenergy_vendor_onboarding_workflow",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-04",
      confidence: "high",
      notes: "Primary Greenhouse job specification.",
    },
    {
      code: "EV-2",
      sourceCode: "SRC-1",
      track: "workflow",
      epistemicType: "fact",
      excerpt:
        "Perform duplicate vendor checks and cross-reference legal names, TINs, and remittance addresses across NetSuite, QuickBooks, and Procore before creating or updating vendor master records.",
      supportedFact:
        "Vendor Master records must be cross-checked for duplicates, legal names, TINs, and addresses across NetSuite, QuickBooks, and Procore.",
      topicKey: "onenergy_cross_erp_checks",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-04",
      confidence: "high",
      notes: null,
    },
    {
      code: "EV-3",
      sourceCode: "SRC-1",
      track: "workflow",
      epistemicType: "fact",
      excerpt:
        "Prepare complete vendor verification packets and route missing documents or field discrepancies back to business requestors and suppliers for resolution.",
      supportedFact:
        "Analysts assemble vendor verification packets and manually route missing docs or discrepancies back to requestors and suppliers.",
      topicKey: "onenergy_verification_packets",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-04",
      confidence: "high",
      notes: null,
    },
    {
      code: "EV-4",
      sourceCode: "SRC-1",
      track: "workflow",
      epistemicType: "fact",
      excerpt:
        "Coordinate mandatory handoff to Treasury for independent bank account and ACH/wire callback verification before any vendor is activated for payment.",
      supportedFact:
        "Treasury owns an independent bank account and ACH/wire callback verification checkpoint before payment activation (must be preserved).",
      topicKey: "onenergy_treasury_handoff",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-04",
      confidence: "high",
      notes: "Critical human control to preserve in any Zamp workflow proposal.",
    },
    {
      code: "EV-5",
      sourceCode: "SRC-3",
      track: "triggers",
      epistemicType: "fact",
      excerpt:
        "Andrea Petersen serves as Chief Financial Officer at ON.energy, overseeing corporate finance, financial reporting, treasury, and trade finance.",
      supportedFact:
        "Andrea Petersen is verified as ON.energy's CFO and oversees corporate finance, financial reporting, and Treasury.",
      topicKey: "onenergy_cfo_andrea_petersen",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-01",
      confidence: "high",
      notes: "Executive sponsor verified on official leadership page.",
    },
    {
      code: "EV-6",
      sourceCode: "SRC-4",
      track: "triggers",
      epistemicType: "fact",
      excerpt:
        "onboarding dozens of engineering, EPC, and equipment suppliers across mission-critical and IPP operating entities while scaling NetSuite and Procore financial controls.",
      supportedFact:
        "ON.energy is actively onboarding dozens of engineering, EPC, and equipment suppliers while scaling NetSuite and Procore controls (Feb 2026).",
      topicKey: "onenergy_supplier_growth_trigger",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-02-11",
      confidence: "high",
      notes: "Timing trigger explaining volume pressure.",
    },
    {
      code: "EV-7",
      sourceCode: "SRC-5",
      track: "triggers",
      epistemicType: "inaccessible",
      excerpt:
        "Search snippet mentions Accounts Payable Manager role at ON.energy (name gated behind login).",
      supportedFact:
        "The Greenhouse listing reports to an AP Manager, but the individual's identity could not be verified publicly because LinkedIn is login-gated.",
      topicKey: "onenergy_ap_manager_identity",
      polarity: "neutral",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: null,
      confidence: "low",
      notes: "Inaccessible source; fall back to verified CFO Andrea Petersen as Executive Sponsor.",
    },
    {
      code: "EV-8",
      sourceCode: "SRC-6",
      track: "existing_automation",
      epistemicType: "fact",
      excerpt:
        "Vendor onboarding document review and pre-Treasury packet preparation remain manual analyst workflows in Accounts Payable.",
      supportedFact:
        "Pre-Treasury vendor onboarding packet preparation is confirmed to remain a manual AP analyst workflow alongside NetSuite consolidation.",
      topicKey: "onenergy_existing_automation",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-01-19",
      confidence: "high",
      notes: null,
    },
  ],
  opportunities: [
    {
      rank: 1,
      title: "Vendor Verification Packet Preparation & Exception Routing",
      businessFunction: "Procurement & Supply Chain / Finance",
      currentWorkflow:
        "Vendor Master Analyst manually collects W-9/W-8 and insurance docs, cross-checks duplicates across QuickBooks, NetSuite, and Procore, chases missing fields, and compiles packets for Treasury callback verification.",
      proposedAutomatedStep:
        "Automate document intake validation, cross-ERP duplicate/TIN checks, verification packet assembly, and missing-document exception routing prior to the Treasury handoff.",
      humanControlsToPreserve: [
        "Independent Treasury bank account and ACH/wire callback verification",
        "Segregation of duties between vendor master updates and invoice payment approval",
      ],
      zampCapabilityId: "vendor-onboarding-verification-packets",
      zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-05", "ZAMP-SRC-06"],
      workflowEvidenceCodes: ["EV-1", "EV-2", "EV-3", "EV-4"],
      timingEvidenceCodes: ["EV-6"],
      timingTriggerSummary:
        "Verified Feb 2026 expansion onboarding dozens of EPC/equipment suppliers alongside an active March 2026 Vendor Master Analyst hiring req.",
      inferencePortion:
        "Inference: exact weekly onboarding packet backlog and average turnaround delay prior to Treasury verification are not publicly disclosed and should be asked as a discovery question.",
      existingAutomation: {
        status: "none_found",
        summary:
          "Official systems note confirms NetSuite consolidation does not automate pre-Treasury vendor packet review (EV-8).",
        evidenceCodes: ["EV-8"],
        liveDate: null,
        deploymentStage: "none",
        remainingGapSummary: null,
        remainingGapEvidenceCodes: [],
      },
      suggestedContactHint:
        "CFO Andrea Petersen (Executive Sponsor overseeing Treasury & corporate finance) since AP Manager identity is unverified publicly.",
    },
    {
      rank: 2,
      title: "Multi-Entity Invoice Matching & ERP Posting",
      businessFunction: "Finance & Accounting",
      currentWorkflow:
        "Accounts Payable separates invoice posting from vendor master maintenance across QuickBooks, NetSuite, and Procore.",
      proposedAutomatedStep:
        "Automate invoice intake, PO/receipt matching, and exception routing before AP Manager approval.",
      humanControlsToPreserve: ["Out-of-tolerance invoice variance approval"],
      zampCapabilityId: "invoice-processing-matching",
      zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-04", "ZAMP-SRC-06"],
      workflowEvidenceCodes: ["EV-2"],
      timingEvidenceCodes: ["EV-6"],
      timingTriggerSummary:
        "Scaling NetSuite and Procore controls across IPP and Mission Critical entities.",
      inferencePortion:
        "Inference: monthly invoice volume and PO-matching exception rate are inferred rather than directly described in the Vendor Master posting.",
      existingAutomation: {
        status: "none_found",
        summary: "No existing invoice AI automation found.",
        evidenceCodes: ["EV-8"],
        liveDate: null,
        deploymentStage: "none",
        remainingGapSummary: null,
        remainingGapEvidenceCodes: [],
      },
      suggestedContactHint: "CFO Andrea Petersen or AP Manager",
    },
  ],
  resolveContacts: (requestedContact) => {
    const clean = requestedContact?.trim() ?? "";
    const lower = clean.toLowerCase();

    const andreaVerified: VerifiedContactInput = {
      name: "Andrea Petersen",
      title: "Chief Financial Officer (CFO)",
      companyName: "ON.energy",
      companyMatchesTarget: true,
      businessUnit: "Corporate Finance & Treasury",
      roleType: "executive_sponsor",
      fitStatus: "fit",
      fitExplanation:
        "Verified on ON.energy's official leadership page as CFO overseeing corporate finance, financial reporting, and Treasury—making her the clear Executive Sponsor for pre-Treasury vendor verification workflows while the AP Manager's name remains publicly unverified.",
      verificationEvidenceCodes: ["EV-5", "EV-4"],
      isRequestedContact: lower.includes("andrea") || lower.includes("petersen") || lower === "cfo",
      recommended: true,
    };

    if (!clean || lower.includes("andrea") || lower.includes("petersen") || lower === "cfo") {
      return [andreaVerified];
    }

    // Case 3: Rep entered a mismatched or unverified / wrong-BU contact
    const isConstructionOrWrongBu =
      lower.includes("construction") ||
      lower.includes("marcus") ||
      lower.includes("field") ||
      lower.includes("sales") ||
      lower.includes("marketing");

    const requestedEntry: VerifiedContactInput = {
      name: clean,
      title: isConstructionOrWrongBu
        ? "Wrong Business Unit / Role Mismatch"
        : "Unverified / Conflicting Role Evidence",
      companyName: "ON.energy",
      companyMatchesTarget: true,
      businessUnit: isConstructionOrWrongBu ? "Field Construction / Non-Finance" : "Unconfirmed Unit",
      roleType: "mismatched",
      fitStatus: "mismatch",
      fitExplanation: isConstructionOrWrongBu
        ? `"${clean}" sits outside Corporate Finance, AP, and Treasury and does not own vendor master verification packets or Treasury bank verification handoffs.`
        : `Public sources could not verify "${clean}" as the current AP Manager or Vendor Master owner at ON.energy (LinkedIn profile search is gated and uncorroborated).`,
      verificationEvidenceCodes: ["EV-7", "EV-5"],
      isRequestedContact: true,
      recommended: false,
    };

    return [requestedEntry, andreaVerified];
  },
  draftForContact: (contact) => {
    const firstName = contact.name.split(" ")[0] || "Andrea";
    const subject = "ON.energy vendor verification packets before Treasury callbacks";
    const body = [
      `Hi ${firstName},`,
      "",
      `I saw ON.energy's Vendor Master Analyst posting alongside your Treasury remit as CFO while scaling EPC and equipment supplier onboarding across NetSuite, QuickBooks, and Procore.`,
      "",
      `Are verification packet checks and missing W-9 or cross-ERP duplicate follow-ups creating bottlenecks before items reach Treasury for independent bank callback verification?`,
      "",
      `Zamp deploys AI employees that validate tax and compliance docs, cross-check vendor records across ERPs, and assemble audit-ready verification packets with exception routing—while keeping Treasury's independent bank verification and approval checkpoints strictly human-owned.`,
      "",
      `Open to a brief 15-minute conversation next week to see if this fits your finance controls roadmap?`,
    ].join("\n");

    return {
      subject,
      body,
      openingFactSummary:
        "References ON.energy's Vendor Master Analyst posting, NetSuite/QuickBooks/Procore scope, EPC/equipment supplier expansion, and Andrea Petersen's CFO/Treasury remit.",
      discoveryQuestion:
        "Asks whether verification packet checks and missing W-9/duplicate follow-ups create bottlenecks before Treasury's independent bank callback verification.",
      proposedAutomationStep:
        "Automating tax/compliance validation, cross-ERP duplicate checks, and verification packet assembly with exception routing.",
      preservedHumanApproval:
        "Explicitly keeps Treasury's independent bank verification and approval checkpoints strictly human-owned.",
      cta: "Low-pressure 15-minute conversation next week.",
      claims: [
        {
          sentenceText:
            "I saw ON.energy's Vendor Master Analyst posting alongside your Treasury remit as CFO while scaling EPC and equipment supplier onboarding across NetSuite, QuickBooks, and Procore.",
          claimTarget: "prospect",
          evidenceIds: ["EV-1", "EV-2", "EV-5", "EV-6"],
        },
        {
          sentenceText:
            "Are verification packet checks and missing W-9 or cross-ERP duplicate follow-ups creating bottlenecks before items reach Treasury for independent bank callback verification?",
          claimTarget: "prospect",
          evidenceIds: ["EV-3", "EV-4"],
        },
        {
          sentenceText:
            "Zamp deploys AI employees that validate tax and compliance docs, cross-check vendor records across ERPs, and assemble audit-ready verification packets with exception routing—while keeping Treasury's independent bank verification and approval checkpoints strictly human-owned.",
          claimTarget: "zamp",
          evidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-05", "ZAMP-SRC-06"],
        },
      ],
    };
  },
};

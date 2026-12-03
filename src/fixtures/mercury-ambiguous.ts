import type { ReplayFixtureBundle } from "@/fixtures/on-energy";

const MERCURY_FINANCIAL_TEXT = `
Mercury Technologies (mercury.com) — Financial Operations & Risk Careers (2026-03-01)
Chargeback & Dispute Operations Specialist
Review incoming card and ACH dispute claims, assemble transaction evidence packets from internal ledgers and merchant records, and escalate high-value disputes for Risk Operations approval.
`;

const MERCURY_FINANCIAL_TRIGGER_TEXT = `
Mercury Expands Commercial Treasury & Working Capital Products (2026-02-24)
Mercury announced new commercial credit card and treasury workflows for scaling businesses, increasing transaction and dispute review volume across its customer operations and risk teams.
`;

const MERCURY_FINANCIAL_TEAM_TEXT = `
Mercury Leadership & Operations
Dan Kang — VP of Finance & Operations at Mercury (mercury.com), overseeing corporate finance, treasury operations, and back-office risk controls.
`;

export const MERCURY_AMBIGUOUS_FIXTURE: ReplayFixtureBundle = {
  key: "mercury-ambiguous",
  label: "Mercury (Disambiguation: mercury.com vs mercurymarine.com)",
  snapshotDate: "2026-03-18",
  companyMatches: (input) => {
    const norm = input.trim().toLowerCase();
    return norm === "mercury" || norm.includes("mercury.com");
  },
  disambiguationCandidates: [
    {
      name: "Mercury Financial Technologies",
      domain: "mercury.com",
      description: "B2B banking, commercial credit cards, and treasury platform for startups and businesses.",
      officialUrl: "https://mercury.com",
      confidenceNote: "Exact name match; fintech & treasury operations.",
    },
    {
      name: "Mercury Marine",
      domain: "mercurymarine.com",
      description: "Marine propulsion systems and outboard engine manufacturer (Brunswick division).",
      officialUrl: "https://www.mercurymarine.com",
      confidenceNote: "Exact name match; industrial marine manufacturing.",
    },
  ],
  verifiedCompany: {
    name: "Mercury Financial Technologies",
    domain: "mercury.com",
    officialUrl: "https://mercury.com/",
    industry: "B2B Banking & Financial Technology",
    summary: "Provides business banking, commercial credit cards, and treasury software.",
    verificationSourceUrl: "https://mercury.com/jobs",
  },
  sources: [
    {
      code: "SRC-1",
      track: "workflow",
      url: "https://mercury.com/jobs/chargeback-dispute-operations-specialist",
      title: "Chargeback & Dispute Operations Specialist — Mercury",
      publisher: "Mercury Careers",
      publishedDate: "2026-03-01",
      accessStatus: "captured",
      accessNote: null,
      capturedText: MERCURY_FINANCIAL_TEXT,
      snippet:
        "Review incoming card and ACH dispute claims, assemble transaction evidence packets from internal ledgers.",
      isOfficial: true,
    },
    {
      code: "SRC-2",
      track: "triggers",
      url: "https://mercury.com/blog/commercial-treasury-expansion-2026",
      title: "Mercury Expands Commercial Treasury & Working Capital Products",
      publisher: "Mercury Blog",
      publishedDate: "2026-02-24",
      accessStatus: "captured",
      accessNote: null,
      capturedText: MERCURY_FINANCIAL_TRIGGER_TEXT,
      snippet: "Increasing transaction and dispute review volume across customer operations and risk teams.",
      isOfficial: true,
    },
    {
      code: "SRC-3",
      track: "triggers",
      url: "https://mercury.com/about",
      title: "About Mercury — Leadership",
      publisher: "Mercury",
      publishedDate: "2026-02-15",
      accessStatus: "captured",
      accessNote: null,
      capturedText: MERCURY_FINANCIAL_TEAM_TEXT,
      snippet: "Dan Kang — VP of Finance & Operations at Mercury (mercury.com).",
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
        "Review incoming card and ACH dispute claims, assemble transaction evidence packets from internal ledgers and merchant records, and escalate high-value disputes for Risk Operations approval.",
      supportedFact:
        "Mercury's Chargeback & Dispute Operations team manually assembles transaction evidence packets across internal ledgers and merchant records.",
      topicKey: "mercury_dispute_evidence_workflow",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-01",
      confidence: "high",
      notes: null,
    },
    {
      code: "EV-2",
      sourceCode: "SRC-2",
      track: "triggers",
      epistemicType: "fact",
      excerpt:
        "Mercury announced new commercial credit card and treasury workflows for scaling businesses, increasing transaction and dispute review volume across its customer operations and risk teams.",
      supportedFact:
        "Commercial credit card and treasury rollout (Feb 2026) is increasing dispute review volume.",
      topicKey: "mercury_volume_trigger",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-02-24",
      confidence: "high",
      notes: null,
    },
    {
      code: "EV-3",
      sourceCode: "SRC-3",
      track: "triggers",
      epistemicType: "fact",
      excerpt:
        "Dan Kang — VP of Finance & Operations at Mercury (mercury.com), overseeing corporate finance, treasury operations, and back-office risk controls.",
      supportedFact:
        "Dan Kang is VP of Finance & Operations overseeing treasury and back-office risk controls at mercury.com.",
      topicKey: "mercury_exec_sponsor",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-02-15",
      confidence: "high",
      notes: null,
    },
  ],
  opportunities: [
    {
      rank: 1,
      title: "Chargeback & Dispute Evidence Packet Assembly",
      businessFunction: "Customer Operations / Finance",
      currentWorkflow:
        "Specialists review card/ACH disputes and manually pull evidence across internal ledgers and merchant records before Risk Operations sign-off.",
      proposedAutomatedStep:
        "Automate transaction evidence gathering, reason-code completeness checks, and packet assembly ahead of human Risk Operations adjudication.",
      humanControlsToPreserve: ["Risk Operations approval on high-value or ambiguous disputes"],
      zampCapabilityId: "chargeback-dispute-evidence",
      zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-02", "ZAMP-SRC-03", "ZAMP-SRC-06"],
      workflowEvidenceCodes: ["EV-1"],
      timingEvidenceCodes: ["EV-2"],
      timingTriggerSummary:
        "Commercial card and treasury launch (Feb 2026) driving higher dispute volume alongside active Dispute Ops hiring.",
      inferencePortion:
        "Inference: exact monthly dispute case volume and packet-prep minutes per dispute are not published.",
      existingAutomation: {
        status: "none_found",
        summary: "No existing automated chargeback evidence assembly found in public sources.",
        evidenceCodes: [],
        liveDate: null,
        deploymentStage: "none",
        remainingGapSummary: null,
        remainingGapEvidenceCodes: [],
      },
      suggestedContactHint: "Dan Kang, VP of Finance & Operations",
    },
  ],
  resolveContacts: () => [
    {
      name: "Dan Kang",
      title: "VP of Finance & Operations",
      companyName: "Mercury Financial Technologies",
      companyMatchesTarget: true,
      businessUnit: "Finance & Risk Operations",
      roleType: "executive_sponsor",
      fitStatus: "fit",
      fitExplanation:
        "Verified as VP of Finance & Operations at mercury.com overseeing treasury and back-office risk controls.",
      verificationEvidenceCodes: ["EV-3"],
      isRequestedContact: false,
      recommended: true,
    },
  ],
  draftForContact: (contact) => {
    const firstName = contact.name.split(" ")[0] || "Dan";
    const subject = "Mercury dispute evidence packets after commercial card expansion";
    const body = [
      `Hi ${firstName},`,
      "",
      `I noticed Mercury's Chargeback & Dispute Operations Specialist opening alongside your recent commercial credit card and treasury expansion.`,
      "",
      `As card and ACH dispute volume scales, is gathering ledger and merchant records into evidence packets slowing down cases before Risk Operations reviews them?`,
      "",
      `Zamp deploys AI employees that assemble complete dispute evidence packets against reason-code checklists—including in a published Fortune 500 FinTech deployment covering chargebacks—while leaving final high-value adjudication strictly with Risk Operations.`,
      "",
      `Worth a quick 15-minute chat next week to compare notes?`,
    ].join("\n");

    return {
      subject,
      body,
      openingFactSummary:
        "References Mercury's Chargeback & Dispute Ops posting and Feb 2026 commercial card/treasury expansion.",
      discoveryQuestion:
        "Asks whether pulling ledger and merchant records into evidence packets slows down review before Risk Operations adjudication.",
      proposedAutomationStep:
        "Assembling complete dispute evidence packets against reason-code checklists.",
      preservedHumanApproval:
        "Leaves final high-value adjudication strictly with Risk Operations.",
      cta: "Quick 15-minute chat next week.",
      claims: [
        {
          sentenceText:
            "I noticed Mercury's Chargeback & Dispute Operations Specialist opening alongside your recent commercial credit card and treasury expansion.",
          claimTarget: "prospect",
          evidenceIds: ["EV-1", "EV-2"],
        },
        {
          sentenceText:
            "As card and ACH dispute volume scales, is gathering ledger and merchant records into evidence packets slowing down cases before Risk Operations reviews them?",
          claimTarget: "prospect",
          evidenceIds: ["EV-1", "EV-2"],
        },
        {
          sentenceText:
            "Zamp deploys AI employees that assemble complete dispute evidence packets against reason-code checklists—including in a published Fortune 500 FinTech deployment covering chargebacks—while leaving final high-value adjudication strictly with Risk Operations.",
          claimTarget: "zamp",
          evidenceIds: ["ZAMP-SRC-02", "ZAMP-SRC-03", "ZAMP-SRC-06"],
        },
      ],
    };
  },
};

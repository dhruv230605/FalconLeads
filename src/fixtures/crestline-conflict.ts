import type { ReplayFixtureBundle } from "@/fixtures/on-energy";

const OLD_PLAN_TEXT = `
Crestline Supply Corp — Q2 2025 Finance Modernization Roadmap (Published 2025-04-10)
Crestline Supply Corp plans to evaluate automated ERP invoice matching later this year, while all North America AP matching currently runs through manual email inbox review.
`;

const NEW_OFFICIAL_UPDATE_TEXT = `
Crestline Supply Corp — 2026 Finance Operations Update (Published 2026-02-18)
Update to our 2025 finance modernization plan: Crestline Supply Corp completed its NetSuite core ledger migration in January 2026 and paused the planned Q2 2025 invoice-automation rollout to focus first on European subsidiaries rather than North America.
`;

const PARTNER_PRESS_RELEASE_TEXT = `
FlowLedger AI Press Release — March 4, 2026
FlowLedger AI announced that Crestline Supply Corp has deployed FlowLedger in live production across 100% of North America 3-way PO invoice matching, eliminating manual AP matching.
`;

const OFFICIAL_CAREERS_CONFLICT_TEXT = `
Crestline Supply Corp — Accounts Payable Specialist, North America (Posted March 12, 2026)
Location: Columbus, OH
Responsibilities: Perform daily manual 3-way invoice matching across POs, packing slips, and vendor invoices in NetSuite for all North America distribution centers, and manually email warehouse leads to resolve quantity variances.
`;

const CFO_TEAM_TEXT = `
Crestline Supply Corp Executive Leadership
Claire Bennett — VP of Finance & Corporate Controller, North America
Claire Bennett leads North America Accounts Payable, financial controls, and close operations at Crestline Supply Corp.
`;

export const CRESTLINE_CONFLICT_FIXTURE: ReplayFixtureBundle = {
  key: "crestline-conflict",
  label: "Crestline Supply Corp (Superseded Plan + Unresolved Conflict)",
  snapshotDate: "2026-03-18",
  companyMatches: (input) => {
    const norm = input.trim().toLowerCase();
    return norm.includes("crestline");
  },
  verifiedCompany: {
    name: "Crestline Supply Corp",
    domain: "crestlinesupply.com",
    officialUrl: "https://www.crestlinesupply.com/",
    industry: "Industrial MRO & Distribution",
    summary: "North American industrial supply distributor running NetSuite across regional warehouses.",
    verificationSourceUrl: "https://www.crestlinesupply.com/leadership",
  },
  sources: [
    {
      code: "SRC-1",
      track: "existing_automation",
      url: "https://www.crestlinesupply.com/blog/q2-2025-finance-roadmap",
      title: "Q2 2025 Finance Modernization Roadmap",
      publisher: "Crestline Supply Corp Blog",
      publishedDate: "2025-04-10",
      accessStatus: "captured",
      accessNote: null,
      capturedText: OLD_PLAN_TEXT,
      snippet: "Crestline Supply Corp plans to evaluate automated ERP invoice matching later this year.",
      isOfficial: true,
    },
    {
      code: "SRC-2",
      track: "existing_automation",
      url: "https://www.crestlinesupply.com/blog/2026-finance-operations-update",
      title: "2026 Finance Operations Update",
      publisher: "Crestline Supply Corp Blog",
      publishedDate: "2026-02-18",
      accessStatus: "captured",
      accessNote: null,
      capturedText: NEW_OFFICIAL_UPDATE_TEXT,
      snippet:
        "Update to our 2025 finance modernization plan: paused the planned invoice-automation rollout to focus on European subsidiaries.",
      isOfficial: true,
    },
    {
      code: "SRC-3",
      track: "existing_automation",
      url: "https://www.flowledger.ai/news/crestline-supply-live-deployment",
      title: "Crestline Supply Corp Goes Live with FlowLedger AI Across North America AP",
      publisher: "FlowLedger AI Press Release",
      publishedDate: "2026-03-04",
      accessStatus: "captured",
      accessNote: null,
      capturedText: PARTNER_PRESS_RELEASE_TEXT,
      snippet:
        "Crestline Supply Corp has deployed FlowLedger in live production across 100% of North America 3-way PO invoice matching.",
      isOfficial: false,
    },
    {
      code: "SRC-4",
      track: "workflow",
      url: "https://jobs.crestlinesupply.com/ap-specialist-north-america",
      title: "Accounts Payable Specialist, North America — Crestline Supply Corp",
      publisher: "Crestline Supply Corp Careers",
      publishedDate: "2026-03-12",
      accessStatus: "captured",
      accessNote: null,
      capturedText: OFFICIAL_CAREERS_CONFLICT_TEXT,
      snippet:
        "Perform daily manual 3-way invoice matching across POs, packing slips, and vendor invoices in NetSuite for all North America distribution centers.",
      isOfficial: true,
    },
    {
      code: "SRC-5",
      track: "triggers",
      url: "https://www.crestlinesupply.com/leadership",
      title: "Leadership — Crestline Supply Corp",
      publisher: "Crestline Supply Corp",
      publishedDate: "2026-02-01",
      accessStatus: "captured",
      accessNote: null,
      capturedText: CFO_TEAM_TEXT,
      snippet: "Claire Bennett — VP of Finance & Corporate Controller, North America.",
      isOfficial: true,
    },
  ],
  evidence: [
    {
      code: "EV-1",
      sourceCode: "SRC-1",
      track: "existing_automation",
      epistemicType: "fact",
      excerpt:
        "Crestline Supply Corp plans to evaluate automated ERP invoice matching later this year, while all North America AP matching currently runs through manual email inbox review.",
      supportedFact:
        "In April 2025, Crestline planned to evaluate automated ERP invoice matching later in 2025.",
      topicKey: "crestline_2025_automation_roadmap",
      polarity: "neutral",
      isPlanOrRoadmap: true,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2025-04-10",
      confidence: "medium",
      notes: "Older 2025 plan — superseded by Feb 2026 official update.",
    },
    {
      code: "EV-2",
      sourceCode: "SRC-2",
      track: "existing_automation",
      epistemicType: "fact",
      excerpt:
        "Update to our 2025 finance modernization plan: Crestline Supply Corp completed its NetSuite core ledger migration in January 2026 and paused the planned Q2 2025 invoice-automation rollout to focus first on European subsidiaries rather than North America.",
      supportedFact:
        "Newer Feb 2026 official update confirms the 2025 invoice-automation plan was paused in favor of European subsidiaries.",
      topicKey: "crestline_2025_automation_roadmap",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: "crestline_2025_automation_roadmap",
      contradictsClaim: null,
      publishedDate: "2026-02-18",
      confidence: "high",
      notes: "Supersedes EV-1.",
    },
    {
      code: "EV-3",
      sourceCode: "SRC-3",
      track: "existing_automation",
      epistemicType: "fact",
      excerpt:
        "FlowLedger AI announced that Crestline Supply Corp has deployed FlowLedger in live production across 100% of North America 3-way PO invoice matching, eliminating manual AP matching.",
      supportedFact:
        "Vendor press release (Mar 4, 2026) claims 100% of Crestline North America 3-way PO invoice matching is live and automated via FlowLedger.",
      topicKey: "crestline_na_3way_matching_status",
      polarity: "contradicts",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: "North America 3-way matching is still manual",
      publishedDate: "2026-03-04",
      confidence: "medium",
      notes: "Conflicts directly with March 12 official AP Specialist job description.",
    },
    {
      code: "EV-4",
      sourceCode: "SRC-4",
      track: "workflow",
      epistemicType: "fact",
      excerpt:
        "Perform daily manual 3-way invoice matching across POs, packing slips, and vendor invoices in NetSuite for all North America distribution centers, and manually email warehouse leads to resolve quantity variances.",
      supportedFact:
        "Official Crestline job posting (Mar 12, 2026) states AP Specialists still perform daily manual 3-way invoice matching across all North America distribution centers.",
      topicKey: "crestline_na_3way_matching_status",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: "FlowLedger automated 100% of North America 3-way matching",
      publishedDate: "2026-03-12",
      confidence: "high",
      notes: "Material contradiction with EV-3 requires human review / hold.",
    },
    {
      code: "EV-5",
      sourceCode: "SRC-5",
      track: "triggers",
      epistemicType: "fact",
      excerpt:
        "Claire Bennett leads North America Accounts Payable, financial controls, and close operations at Crestline Supply Corp.",
      supportedFact:
        "Claire Bennett is VP of Finance & Corporate Controller overseeing North America AP.",
      topicKey: "crestline_controller",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-02-01",
      confidence: "high",
      notes: null,
    },
  ],
  opportunities: [
    {
      rank: 1,
      title: "North America 3-Way Invoice Matching & Variance Escalation",
      businessFunction: "Finance & Accounting",
      currentWorkflow:
        "North America AP Specialists match POs, packing slips, and vendor invoices in NetSuite and email warehouse leads on quantity variances.",
      proposedAutomatedStep:
        "Automate 3-way matching and warehouse variance packet routing ahead of AP controller sign-off.",
      humanControlsToPreserve: ["Quantity variance approval by Controller / warehouse lead"],
      zampCapabilityId: "invoice-processing-matching",
      zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-04", "ZAMP-SRC-06"],
      workflowEvidenceCodes: ["EV-4"],
      timingEvidenceCodes: ["EV-2"],
      timingTriggerSummary:
        "NetSuite core ledger migration completed Jan 2026 (EV-2), while a March 2026 vendor press release conflicts with a March 2026 job req.",
      inferencePortion:
        "Whether FlowLedger covers only a subset of invoices or the job req reflects outdated boilerplate cannot be resolved from public sources alone.",
      existingAutomation: {
        status: "uncertain_conflict",
        summary:
          "Unresolved conflict: FlowLedger press release (EV-3, Mar 4) claims 100% live automation in North America, while Crestline's official job posting (EV-4, Mar 12) describes daily manual 3-way matching.",
        evidenceCodes: ["EV-3", "EV-4"],
        liveDate: "2026-03-04",
        deploymentStage: "live_deployment",
        remainingGapSummary: null,
        remainingGapEvidenceCodes: [],
      },
      suggestedContactHint: "Claire Bennett, VP of Finance & Corporate Controller",
    },
  ],
  resolveContacts: () => [
    {
      name: "Claire Bennett",
      title: "VP of Finance & Corporate Controller, North America",
      companyName: "Crestline Supply Corp",
      companyMatchesTarget: true,
      businessUnit: "Corporate Finance & Accounts Payable",
      roleType: "workflow_owner",
      fitStatus: "fit",
      fitExplanation:
        "Verified on Crestline's leadership page as overseeing North America AP and financial controls; however, outreach is held pending resolution of conflicting automation evidence.",
      verificationEvidenceCodes: ["EV-5"],
      isRequestedContact: false,
      recommended: true,
    },
  ],
  draftForContact: (contact, _opportunity, repResolution, evidenceItems) => {
    const firstName = contact.name.split(" ")[0] || "Claire";
    const hasRepEv = Boolean(evidenceItems?.some((e) => e.code === "EV-REP"));
    const preferredManual =
      repResolution?.preferredEvidenceCode === "EV-4" ||
      evidenceItems?.some((e) => e.code === "EV-4" && e.epistemicType === "fact");

    const subject = "Crestline North America 3-way matching after NetSuite migration";
    const sentence1 =
      "Congrats on Crestline completing the NetSuite core ledger migration and prioritizing your Finance controls roadmap.";
    const sentence2 = preferredManual
      ? "With your Columbus AP team still handling daily manual 3-way matching across North America distribution centers, are warehouse quantity-variance follow-ups slowing down approvals?"
      : "Following your NetSuite rollout, are North America warehouse quantity-variance follow-ups and 3-way matching exceptions still handled manually by AP?";
    const sentence3 =
      "Zamp deploys AI employees that extract line items, run PO and packing-slip matching, and prepare variance packets with audit trails while keeping controller and warehouse sign-off human-owned.";
    const sentence4 = "Worth a quick 15-minute conversation next week?";

    const s2Evidence = preferredManual ? ["EV-4"] : ["EV-2"];
    if (hasRepEv) s2Evidence.push("EV-REP");

    return {
      subject,
      body: [`Hi ${firstName},`, "", sentence1, "", sentence2, "", sentence3, "", sentence4].join(
        "\n"
      ),
      openingFactSummary:
        "References Crestline's Jan 2026 NetSuite core ledger migration (EV-2).",
      discoveryQuestion:
        "Frames North America 3-way matching and warehouse variance follow-ups carefully based on rep resolution.",
      proposedAutomationStep:
        "Line-item extraction, PO/packing-slip matching, and variance packet preparation.",
      preservedHumanApproval: "Keeps controller and warehouse quantity-variance approvals human-owned.",
      cta: "Quick 15-minute conversation next week.",
      claims: [
        {
          sentenceText: sentence1,
          claimTarget: "prospect",
          evidenceIds: ["EV-2"],
        },
        {
          sentenceText: sentence2,
          claimTarget: "prospect",
          evidenceIds: s2Evidence,
        },
        {
          sentenceText: sentence3,
          claimTarget: "zamp",
          evidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-04", "ZAMP-SRC-06"],
        },
      ],
    };
  },
};

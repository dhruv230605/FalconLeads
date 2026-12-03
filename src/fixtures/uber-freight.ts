import type { ReplayFixtureBundle } from "@/fixtures/on-energy";

const UBER_FREIGHT_JOB_TEXT = `
Uber Freight — Associate Manager, Accounts Payable (Freight Audit)
Location: Rogers, AR
Greenhouse Requisition: 5464054008

Role Summary:
Lead a specialized team in Freight Audit & Accounts Payable overseeing carrier payment compliance, complex freight discrepancy escalations, audit KPIs, and carrier dispute resolution across North American loads. Team members focus on complex edge cases, detention/lumper dispute escalations, and financial controls bridging legacy freight auditing with automated payment tooling.
`;

const UBER_FREIGHT_DOCAI_BLOG_TEXT = `
From paper to payment: How AI is automating Uber Freight's core payment and auditing operations
Published: March 2026 | Uber Freight Engineering & Operations Blog

Uber Freight has deployed DocAI in production across its core carrier payment and freight auditing operations. Using an ensemble "council of LLMs" alongside OCR and computer vision, DocAI automatically classifies Proof of Delivery (POD), Bills of Lading (BOL), lumper receipts, and detention records, extracts PO numbers and line items, and audits every line item against load records at greater than 99% accuracy.

By shifting from manual review to touchless auto-approval for verified documents, DocAI triggers instant carrier payouts, cuts billing disputes in half, and has already freed roughly 2,500 hours of logistics expert time—leaving internal AP and freight audit specialists to handle only complex escalations.
`;

const UBER_FREIGHT_LEADERSHIP_TEXT = `
Uber Freight Leadership & Finance Operations
Accounts Payable and Freight Audit operations report under Uber Freight's Finance & Carrier Operations organization, with Rogers, AR serving as a core freight audit hub alongside DocAI automation.
`;

export const UBER_FREIGHT_FIXTURE: ReplayFixtureBundle = {
  key: "uber-freight",
  label: "Uber Freight (Held: Existing DocAI Automation)",
  snapshotDate: "2026-03-18",
  companyMatches: (input) => {
    const norm = input.trim().toLowerCase();
    return norm.includes("uber freight") || norm.includes("uberfreight");
  },
  verifiedCompany: {
    name: "Uber Freight",
    domain: "uberfreight.com",
    officialUrl: "https://www.uberfreight.com/",
    industry: "Enterprise Logistics & Freight Brokerage",
    summary:
      "Operates a digital freight network and managed transportation platform handling carrier payments and freight auditing.",
    verificationSourceUrl:
      "https://www.uberfreight.com/en-US/blog/from-paper-to-payment-how-ai-is-automating-uber-freights-core-payment",
  },
  sources: [
    {
      code: "SRC-1",
      track: "workflow",
      url: "https://job-boards.greenhouse.io/uberfreight/jobs/5464054008",
      title: "Associate Manager, Accounts Payable (Freight Audit) — Uber Freight",
      publisher: "Greenhouse (Uber Freight Official Careers)",
      publishedDate: "2026-03-02",
      accessStatus: "captured",
      accessNote: null,
      capturedText: UBER_FREIGHT_JOB_TEXT,
      snippet:
        "Lead a specialized team in Freight Audit & Accounts Payable overseeing complex discrepancy escalations and carrier payment compliance.",
      isOfficial: true,
    },
    {
      code: "SRC-2",
      track: "existing_automation",
      url: "https://www.uberfreight.com/en-US/blog/from-paper-to-payment-how-ai-is-automating-uber-freights-core-payment",
      title:
        "From paper to payment: How AI is automating Uber Freight's core payment and auditing operations",
      publisher: "Uber Freight Official Blog",
      publishedDate: "2026-03-10",
      accessStatus: "captured",
      accessNote: null,
      capturedText: UBER_FREIGHT_DOCAI_BLOG_TEXT,
      snippet:
        "DocAI is live in production, auditing POD, BOL, and lumper receipts against load records at >99% accuracy for touchless carrier payouts.",
      isOfficial: true,
    },
    {
      code: "SRC-3",
      track: "triggers",
      url: "https://www.uberfreight.com/en-US/freight-audit-operations",
      title: "Uber Freight Finance & Carrier Operations Hub",
      publisher: "Uber Freight",
      publishedDate: "2026-02-20",
      accessStatus: "captured",
      accessNote: null,
      capturedText: UBER_FREIGHT_LEADERSHIP_TEXT,
      snippet:
        "Accounts Payable and Freight Audit operations hub in Rogers, AR works alongside DocAI automation.",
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
        "Team members focus on complex edge cases, detention/lumper dispute escalations, and financial controls bridging legacy freight auditing with automated payment tooling.",
      supportedFact:
        "Uber Freight's Rogers, AR Freight Audit AP team manages complex edge cases and detention/lumper dispute escalations alongside automated payment tooling.",
      topicKey: "uber_freight_audit_team",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-02",
      confidence: "high",
      notes: null,
    },
    {
      code: "EV-2",
      sourceCode: "SRC-2",
      track: "existing_automation",
      epistemicType: "fact",
      excerpt:
        "DocAI automatically classifies Proof of Delivery (POD), Bills of Lading (BOL), lumper receipts, and detention records, extracts PO numbers and line items, and audits every line item against load records at greater than 99% accuracy.",
      supportedFact:
        "Uber Freight already deployed DocAI live in production (March 2026) to classify, extract, and audit POD/BOL/lumper/detention documents at >99% accuracy.",
      topicKey: "uber_docai_coverage",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-10",
      confidence: "high",
      notes: "Live production deployment—blocks broad document verification pitch.",
    },
    {
      code: "EV-3",
      sourceCode: "SRC-2",
      track: "existing_automation",
      epistemicType: "fact",
      excerpt:
        "By shifting from manual review to touchless auto-approval for verified documents, DocAI triggers instant carrier payouts, cuts billing disputes in half, and has already freed roughly 2,500 hours of logistics expert time",
      supportedFact:
        "DocAI already handles touchless auto-approval and carrier payouts, cutting billing disputes in half and freeing ~2,500 hours.",
      topicKey: "uber_docai_touchless_payment",
      polarity: "supports",
      isPlanOrRoadmap: false,
      supersedesTopic: null,
      contradictsClaim: null,
      publishedDate: "2026-03-10",
      confidence: "high",
      notes: null,
    },
  ],
  opportunities: [
    {
      rank: 1,
      title: "Freight Document Verification & Touchless Carrier Payment",
      businessFunction: "Finance & Accounting",
      currentWorkflow:
        "Carrier POD, BOL, lumper, and detention document verification and audit prior to payment release.",
      proposedAutomatedStep:
        "Automate freight document extraction, load matching, and touchless payment approval.",
      humanControlsToPreserve: ["Complex exception approval"],
      zampCapabilityId: "invoice-processing-matching",
      zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-04", "ZAMP-SRC-06"],
      workflowEvidenceCodes: ["EV-1"],
      timingEvidenceCodes: ["EV-1"],
      timingTriggerSummary: "Hiring Associate Manager for Freight Audit AP in Rogers, AR.",
      inferencePortion: "Broad automation gap would be pure assumption given DocAI.",
      existingAutomation: {
        status: "already_covered",
        summary:
          "Uber Freight's live DocAI system (March 2026) already covers POD/BOL/lumper verification, load matching (>99% accuracy), and touchless carrier payments.",
        evidenceCodes: ["EV-2", "EV-3"],
        liveDate: "2026-03-10",
        deploymentStage: "live_deployment",
        remainingGapSummary: null,
        remainingGapEvidenceCodes: [],
      },
      suggestedContactHint: "Associate Manager, Accounts Payable (Freight Audit)",
    },
    {
      rank: 2,
      title: "Post-DocAI Detention & Lumper Escalation Packet Assembly",
      businessFunction: "Customer Operations / Finance",
      currentWorkflow:
        "Human specialists resolve complex detention/lumper dispute escalations left over by DocAI.",
      proposedAutomatedStep:
        "Pre-assemble third-party dispute evidence packets for remaining edge-case escalations.",
      humanControlsToPreserve: ["Final carrier dispute adjudication"],
      zampCapabilityId: "chargeback-dispute-evidence",
      zampEvidenceIds: ["ZAMP-SRC-01", "ZAMP-SRC-02", "ZAMP-SRC-03", "ZAMP-SRC-06"],
      workflowEvidenceCodes: ["EV-1"],
      timingEvidenceCodes: ["EV-1"],
      timingTriggerSummary: "Hiring manager overseeing complex edge-case escalations.",
      inferencePortion:
        "Public sources do not prove whether DocAI leaves an unautomated evidence-assembly gap versus purely judgment-based escalations.",
      existingAutomation: {
        status: "partial_gap_evidenced",
        summary:
          "DocAI already cut billing disputes in half and routes edge cases to specialists; no primary source proves a distinct unautomated manual workflow gap.",
        evidenceCodes: ["EV-2", "EV-3"],
        liveDate: "2026-03-10",
        deploymentStage: "live_deployment",
        remainingGapSummary:
          "Insufficient proof of a separate manual back-office gap outside DocAI.",
        remainingGapEvidenceCodes: [],
      },
      suggestedContactHint: "Associate Manager, Accounts Payable (Freight Audit)",
    },
  ],
  resolveContacts: (requestedContact) => {
    const clean = requestedContact?.trim();
    return [
      {
        name: clean || "Freight Audit AP Manager (Role-Verified via Req #5464054008)",
        title: "Associate Manager, Accounts Payable (Freight Audit)",
        companyName: "Uber Freight",
        companyMatchesTarget: true,
        businessUnit: "Accounts Payable / Freight Audit",
        roleType: clean ? "workflow_owner" : "unverified",
        fitStatus: clean ? "fit" : "unverified",
        fitExplanation: clean
          ? `Role matches Freight Audit AP scope in Rogers, AR, though broad pitch is still held due to live DocAI automation.`
          : "Requisition #5464054008 identifies the Freight Audit AP manager role, though a named incumbent is not publicly verified.",
        verificationEvidenceCodes: ["EV-1"],
        isRequestedContact: Boolean(clean),
        recommended: true,
      },
    ];
  },
  draftForContact: (contact, opportunity, repResolution, evidenceItems) => {
    const firstName =
      contact.name.includes("(") || contact.name.toLowerCase().includes("manager")
        ? "there"
        : contact.name.split(" ")[0] || "there";
    const hasRepEv = Boolean(evidenceItems?.some((e) => e.code === "EV-REP"));
    const scopeNote =
      repResolution?.note?.trim() ||
      opportunity.proposedAutomatedStep ||
      "detention and lumper dispute evidence assembly";

    const subject = "Uber Freight carrier dispute exceptions beyond DocAI";
    const sentence1 =
      "I read Uber Freight’s engineering post on DocAI automating POD, BOL, and lumper audits alongside your Rogers Freight Audit AP opening.";
    const sentence2 = hasRepEv
      ? `Given ${scopeNote}, are remaining exception packets still requiring manual cross-system follow-up before human specialist sign-off?`
      : "Even with DocAI handling touchless matches, are complex detention and lumper exception packets still requiring manual cross-system assembly before specialist adjudication?";
    const sentence3 =
      "Zamp builds AI employees that assemble dispute evidence and exception packets with full audit trails—similar to our published Fortune 500 FinTech chargebacks deployment—while keeping final dispute decisions with your team.";
    const sentence4 = "Open to a brief 15-minute chat next week to compare notes?";

    return {
      subject,
      body: [`Hi ${firstName},`, "", sentence1, "", sentence2, "", sentence3, "", sentence4].join(
        "\n"
      ),
      openingFactSummary:
        "References Uber Freight's live DocAI post and Freight Audit AP req #5464054008.",
      discoveryQuestion:
        "Asks as an open question whether narrower exception packets still need manual assembly outside DocAI.",
      proposedAutomationStep: scopeNote,
      preservedHumanApproval: "Keeps final carrier dispute adjudication with AP specialists.",
      cta: "Brief 15-minute chat next week.",
      claims: [
        {
          sentenceText: sentence1,
          claimTarget: "prospect",
          evidenceIds: ["EV-1", "EV-2"],
        },
        {
          sentenceText: sentence2,
          claimTarget: "prospect",
          evidenceIds: hasRepEv ? ["EV-1", "EV-REP"] : ["EV-1"],
        },
        {
          sentenceText: sentence3,
          claimTarget: "zamp",
          evidenceIds: ["ZAMP-SRC-02", "ZAMP-SRC-03", "ZAMP-SRC-06"],
        },
      ],
    };
  },
};

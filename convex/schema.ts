import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Translation of prisma/schema.prisma.
// - Convex generates `_id`; every Prisma `id` and relation scalar name otherwise stays the same.
// - All DateTime columns are epoch milliseconds (`v.number()`).
// - Columns that were `@unique` in Prisma are indexed here but Convex has no unique
//   indexes, so mutations must check them first (see convex/lib/unique.ts).
export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    passwordHash: v.string(),
    role: v.string(),
    branchId: v.optional(v.id("branches")),
    borrowerId: v.optional(v.id("borrowers")),
    active: v.boolean(),
    lastLoginAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
    // Prisma id retained while the remaining services still use the SQLite store.
    legacyId: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_role", ["role"])
    .index("by_borrower", ["borrowerId"])
    .index("by_legacy_id", ["legacyId"]),

  passwordResetTokens: defineTable({
    userId: v.id("users"),
    tokenHash: v.string(),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_user", ["userId"]),

  branches: defineTable({
    name: v.string(),
    code: v.string(),
    region: v.string(),
    city: v.string(),
    state: v.string(),
    createdAt: v.number(),
    legacyId: v.optional(v.string()),
  })
    .index("by_code", ["code"])
    .index("by_region", ["region"]),

  portfolios: defineTable({
    name: v.string(),
    code: v.string(),
    clientName: v.string(),
    createdAt: v.number(),
  }).index("by_code", ["code"]),

  borrowers: defineTable({
    name: v.string(),
    phoneMasked: v.string(),
    phoneEnc: v.string(),
    email: v.optional(v.string()),
    city: v.string(),
    state: v.string(),
    pincode: v.string(),
    address: v.optional(v.string()),
    language: v.string(),
    createdAt: v.number(),
    legacyId: v.optional(v.string()),
  })
    .index("by_city", ["city"])
    .index("by_state", ["state"])
    .index("by_pincode", ["pincode"]),

  loanAccounts: defineTable({
    accountNumberMasked: v.string(),
    accountNumberHash: v.string(),
    borrowerId: v.id("borrowers"),
    portfolioId: v.id("portfolios"),
    branchId: v.id("branches"),
    product: v.string(),
    disbursedAmount: v.number(),
    emiAmount: v.number(),
    outstanding: v.number(),
    overdueAmount: v.number(),
    dpd: v.number(),
    missedEmis: v.number(),
    repaymentScore: v.number(),
    contactability: v.number(),
    recoveryHistory: v.number(),
    lastPaymentAt: v.optional(v.number()),
    openedAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_account_number_hash", ["accountNumberHash"])
    .index("by_borrower", ["borrowerId"])
    .index("by_branch", ["branchId"])
    .index("by_portfolio", ["portfolioId"])
    .index("by_dpd", ["dpd"]),

  overdueCases: defineTable({
    caseCode: v.string(),
    loanAccountId: v.id("loanAccounts"),
    borrowerId: v.id("borrowers"),
    portfolioId: v.id("portfolios"),
    branchId: v.id("branches"),
    status: v.string(),
    channel: v.string(),
    channelReason: v.optional(v.string()),
    channelOverridden: v.boolean(),
    priority: v.string(),
    riskScore: v.number(),
    riskCategory: v.string(),
    assignedAgentId: v.optional(v.id("agents")),
    assignedAt: v.optional(v.number()),
    nextActionAt: v.optional(v.number()),
    lastActivityAt: v.number(),
    currentOutstanding: v.number(),
    overdueAmount: v.number(),
    openedAt: v.number(),
    closedAt: v.optional(v.number()),
    version: v.number(),
    isDemo: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_case_code", ["caseCode"])
    .index("by_loan_account", ["loanAccountId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"])
    .index("by_channel", ["channel"])
    .index("by_risk_category", ["riskCategory"])
    .index("by_assigned_agent", ["assignedAgentId"])
    .index("by_branch", ["branchId"])
    .index("by_portfolio", ["portfolioId"])
    .index("by_next_action_at", ["nextActionAt"]),

  caseStatusHistory: defineTable({
    caseId: v.id("overdueCases"),
    fromStatus: v.optional(v.string()),
    toStatus: v.string(),
    actorId: v.optional(v.id("users")),
    note: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_case", ["caseId", "createdAt"]),

  riskScores: defineTable({
    caseId: v.id("overdueCases"),
    score: v.number(),
    category: v.string(),
    explanation: v.string(),
    ruleVersion: v.string(),
    createdAt: v.number(),
  })
    .index("by_case", ["caseId", "createdAt"])
    .index("by_category", ["category"]),

  riskScoreFactors: defineTable({
    riskScoreId: v.id("riskScores"),
    key: v.string(),
    label: v.string(),
    contribution: v.number(),
    weight: v.number(),
    rawValue: v.string(),
    direction: v.string(),
  }).index("by_risk_score", ["riskScoreId"]),

  scoringRuleVersions: defineTable({
    version: v.string(),
    label: v.string(),
    weights: v.string(),
    thresholds: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
  }).index("by_version", ["version"]),

  agents: defineTable({
    name: v.string(),
    employeeCode: v.string(),
    phone: v.string(),
    branchId: v.id("branches"),
    capacity: v.number(),
    status: v.string(),
    rating: v.number(),
    recoveryTotal: v.number(),
    visitsCompleted: v.number(),
    lat: v.number(),
    lng: v.number(),
    userId: v.optional(v.id("users")),
    createdAt: v.number(),
    legacyId: v.optional(v.string()),
  })
    .index("by_employee_code", ["employeeCode"])
    .index("by_branch", ["branchId"])
    .index("by_user", ["userId"]),

  agentTerritories: defineTable({
    agentId: v.id("agents"),
    pincode: v.string(),
    city: v.string(),
    state: v.string(),
  })
    .index("by_agent_pincode", ["agentId", "pincode"])
    .index("by_pincode", ["pincode"]),

  agentAssignments: defineTable({
    caseId: v.id("overdueCases"),
    agentId: v.id("agents"),
    assignedById: v.id("users"),
    assignedAt: v.number(),
    unassignedAt: v.optional(v.number()),
    reason: v.optional(v.string()),
  })
    .index("by_case", ["caseId"])
    .index("by_agent", ["agentId"]),

  visits: defineTable({
    caseId: v.id("overdueCases"),
    agentId: v.id("agents"),
    checkInAt: v.number(),
    checkOutAt: v.optional(v.number()),
    lat: v.number(),
    lng: v.number(),
    accuracy: v.optional(v.number()),
    result: v.string(),
    notes: v.optional(v.string()),
    idempotencyKey: v.string(),
    clientCreatedAt: v.optional(v.number()),
    syncedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_idempotency_key", ["idempotencyKey"])
    .index("by_case", ["caseId"])
    .index("by_agent_check_in", ["agentId", "checkInAt"]),

  callLogs: defineTable({
    caseId: v.id("overdueCases"),
    agentId: v.id("agents"),
    outcome: v.string(),
    durationSec: v.number(),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_case", ["caseId"])
    .index("by_agent", ["agentId"]),

  borrowerNotes: defineTable({
    caseId: v.id("overdueCases"),
    authorId: v.id("users"),
    source: v.string(),
    text: v.string(),
    language: v.string(),
    sentiment: v.optional(v.string()),
    confidence: v.optional(v.number()),
    audioRef: v.optional(v.string()),
    clientRef: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_case", ["caseId", "createdAt"])
    .index("by_client_ref", ["clientRef"])
    .index("by_author", ["authorId"]),

  sentimentRecords: defineTable({
    caseId: v.optional(v.id("overdueCases")),
    noteId: v.optional(v.id("borrowerNotes")),
    borrowerId: v.id("borrowers"),
    city: v.string(),
    state: v.string(),
    label: v.string(),
    confidence: v.number(),
    reasons: v.string(),
    source: v.string(),
    observedAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_city", ["city"])
    .index("by_state", ["state"])
    .index("by_label", ["label"])
    .index("by_observed_at", ["observedAt"])
    .index("by_note", ["noteId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_case", ["caseId"]),

  digitalCampaigns: defineTable({
    name: v.string(),
    channel: v.string(),
    status: v.string(),
    portfolioId: v.optional(v.id("portfolios")),
    audienceFilter: v.string(),
    templateId: v.optional(v.id("messageTemplates")),
    scheduledAt: v.optional(v.number()),
    createdById: v.id("users"),
    sentCount: v.number(),
    deliveredCount: v.number(),
    failedCount: v.number(),
    clickedCount: v.number(),
    paidCount: v.number(),
    recoveredAmount: v.number(),
    cost: v.number(),
    createdAt: v.number(),
  })
    .index("by_portfolio", ["portfolioId"])
    .index("by_status", ["status"]),

  messageTemplates: defineTable({
    name: v.string(),
    channel: v.string(),
    language: v.string(),
    body: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
  }).index("by_channel", ["channel"]),

  outboundMessages: defineTable({
    campaignId: v.optional(v.id("digitalCampaigns")),
    caseId: v.id("overdueCases"),
    channel: v.string(),
    templateId: v.optional(v.id("messageTemplates")),
    status: v.string(),
    providerRef: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    deliveredAt: v.optional(v.number()),
    clickedAt: v.optional(v.number()),
    error: v.optional(v.string()),
    cost: v.number(),
    createdAt: v.number(),
  })
    .index("by_case", ["caseId"])
    .index("by_campaign", ["campaignId"])
    .index("by_status", ["status"])
    .index("by_provider_ref", ["providerRef"]),

  communicationPreferences: defineTable({
    borrowerId: v.id("borrowers"),
    consent: v.boolean(),
    optOut: v.boolean(),
    quietStart: v.number(),
    quietEnd: v.number(),
    maxPerWeek: v.number(),
    preferredChannel: v.string(),
  }).index("by_borrower", ["borrowerId"]),

  paymentTransactions: defineTable({
    txnRef: v.string(),
    caseId: v.id("overdueCases"),
    borrowerId: v.id("borrowers"),
    amount: v.number(),
    channel: v.string(),
    status: v.string(),
    gateway: v.string(),
    gatewayRef: v.optional(v.string()),
    idempotencyKey: v.string(),
    linkUrl: v.optional(v.string()),
    linkToken: v.optional(v.string()),
    failureReason: v.optional(v.string()),
    createdAt: v.number(),
    confirmedAt: v.optional(v.number()),
    verifiedAt: v.optional(v.number()),
  })
    .index("by_txn_ref", ["txnRef"])
    .index("by_gateway_ref", ["gatewayRef"])
    .index("by_idempotency_key", ["idempotencyKey"])
    .index("by_link_token", ["linkToken"])
    .index("by_case", ["caseId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"]),

  paymentWebhookEvents: defineTable({
    eventId: v.string(),
    provider: v.string(),
    signatureValid: v.boolean(),
    payload: v.string(),
    receivedAt: v.number(),
    processedAt: v.optional(v.number()),
    result: v.optional(v.string()),
  }).index("by_event_id", ["eventId"]),

  paymentReceipts: defineTable({
    transactionId: v.id("paymentTransactions"),
    receiptNo: v.string(),
    issuedAt: v.number(),
    amount: v.number(),
  })
    .index("by_transaction", ["transactionId"])
    .index("by_receipt_no", ["receiptNo"]),

  reconciliationRecords: defineTable({
    transactionId: v.id("paymentTransactions"),
    status: v.string(),
    notes: v.optional(v.string()),
    resolvedById: v.optional(v.id("users")),
    resolvedAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_transaction", ["transactionId"]),

  loanApplications: defineTable({
    reference: v.string(),
    borrowerId: v.id("borrowers"),
    amount: v.number(),
    purpose: v.string(),
    tenureMonths: v.number(),
    monthlyIncome: v.number(),
    employment: v.string(),
    status: v.string(),
    sanctionedAmount: v.optional(v.number()),
    interestRate: v.optional(v.number()),
    tenureApproved: v.optional(v.number()),
    emiAmount: v.optional(v.number()),
    decisionNote: v.optional(v.string()),
    decidedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_reference", ["reference"])
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"]),

  repaymentOrders: defineTable({
    applicationId: v.id("loanApplications"),
    borrowerId: v.id("borrowers"),
    receipt: v.string(),
    orderId: v.string(),
    paymentId: v.optional(v.string()),
    amount: v.number(),
    currency: v.string(),
    status: v.string(),
    method: v.optional(v.string()),
    signatureVerified: v.boolean(),
    failureReason: v.optional(v.string()),
    createdAt: v.number(),
    paidAt: v.optional(v.number()),
  })
    .index("by_receipt", ["receipt"])
    .index("by_order_id", ["orderId"])
    .index("by_payment_id", ["paymentId"])
    .index("by_application", ["applicationId"])
    .index("by_status", ["status"]),

  promisesToPay: defineTable({
    caseId: v.id("overdueCases"),
    borrowerId: v.id("borrowers"),
    amount: v.number(),
    promisedDate: v.number(),
    recordedAt: v.number(),
    recordedById: v.id("users"),
    agentId: v.optional(v.id("agents")),
    status: v.string(),
    originalStatement: v.string(),
    fulfilledAt: v.optional(v.number()),
    brokenAt: v.optional(v.number()),
    rescheduledTo: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_case", ["caseId"])
    .index("by_status_promised_date", ["status", "promisedDate"])
    .index("by_borrower", ["borrowerId"]),

  disputes: defineTable({
    caseId: v.id("overdueCases"),
    category: v.string(),
    description: v.string(),
    status: v.string(),
    raisedAt: v.number(),
    raisedById: v.id("users"),
    resolvedAt: v.optional(v.number()),
    resolution: v.optional(v.string()),
  }).index("by_case", ["caseId"]),

  escalations: defineTable({
    caseId: v.id("overdueCases"),
    type: v.string(),
    reason: v.string(),
    status: v.string(),
    createdById: v.id("users"),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  }).index("by_case", ["caseId"]),

  notifications: defineTable({
    userId: v.id("users"),
    title: v.string(),
    body: v.string(),
    kind: v.string(),
    read: v.boolean(),
    href: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_read", ["userId", "read"])
    .index("by_user_created", ["userId", "createdAt"]),

  auditEvents: defineTable({
    eventId: v.string(),
    actorId: v.optional(v.id("users")),
    actorRole: v.string(),
    action: v.string(),
    entityType: v.string(),
    entityId: v.string(),
    caseId: v.optional(v.id("overdueCases")),
    prevValue: v.optional(v.string()),
    newValue: v.optional(v.string()),
    source: v.string(),
    correlationId: v.string(),
    ip: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_event_id", ["eventId"])
    .index("by_created_at", ["createdAt"])
    .index("by_case", ["caseId"])
    .index("by_action", ["action"])
    .index("by_actor", ["actorId"])
    .index("by_correlation", ["correlationId"]),

  importJobs: defineTable({
    fileName: v.string(),
    portfolioId: v.id("portfolios"),
    uploadedById: v.id("users"),
    status: v.string(),
    totalRows: v.number(),
    validRows: v.number(),
    duplicateRows: v.number(),
    errorRows: v.number(),
    mapping: v.string(),
    rowsPayload: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_portfolio", ["portfolioId"])
    .index("by_uploaded_by", ["uploadedById"])
    .index("by_status", ["status"]),

  importErrors: defineTable({
    importJobId: v.id("importJobs"),
    rowNumber: v.number(),
    field: v.optional(v.string()),
    message: v.string(),
    rawRow: v.string(),
    caseId: v.optional(v.id("overdueCases")),
  }).index("by_import_job", ["importJobId"]),

  scheduledTasks: defineTable({
    kind: v.string(),
    caseId: v.optional(v.id("overdueCases")),
    dueAt: v.number(),
    status: v.string(),
    payload: v.string(),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
    error: v.optional(v.string()),
  })
    .index("by_status_due_at", ["status", "dueAt"])
    .index("by_case", ["caseId"]),

  whatsappInboundMessages: defineTable({
    waMessageId: v.string(),
    from: v.string(),
    contactName: v.optional(v.string()),
    type: v.string(),
    text: v.optional(v.string()),
    timestamp: v.number(),
    phoneNumberId: v.optional(v.string()),
    wabaId: v.optional(v.string()),
    raw: v.string(),
    receivedAt: v.number(),
  })
    .index("by_wa_message", ["waMessageId"])
    .index("by_from", ["from"]),

  whatsappStatusEvents: defineTable({
    waMessageId: v.string(),
    status: v.string(),
    recipient: v.string(),
    timestamp: v.number(),
    phoneNumberId: v.optional(v.string()),
    error: v.optional(v.string()),
    receivedAt: v.number(),
  })
    .index("by_wa_message", ["waMessageId"])
    .index("by_status", ["status"]),

  whatsappConsents: defineTable({
    borrowerId: v.id("borrowers"),
    status: v.string(), // OPTED_IN | OPTED_OUT
    source: v.string(), // SIGNUP | AGENT | INBOUND_STOP | ADMIN
    evidence: v.optional(v.string()),
    phoneMasked: v.optional(v.string()),
    recordedAt: v.number(),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_status", ["status"]),
});


import { db } from "./db";
import type { SessionUser } from "./auth";
import { hashAccountNumber, maskAccountNumber, maskPhone, encryptSensitive } from "./masking";
import { recalculateRisk } from "./case-service";
import { rankAgentsForCase, type AgentCandidate } from "./allocation";
import { recordAudit } from "./audit";
import { assertPermission, branchScope } from "./rbac";
import { ApiError, ConflictError, NotFoundError } from "./errors";
import { DEFAULT_RISK_RULES, scoreRisk, recommendChannel } from "./risk-engine";
import { IMPORT_FIELDS, autoMap, SAMPLE_CSV } from "./import-fields";
export { IMPORT_FIELDS, autoMap, SAMPLE_CSV };

interface RawRow {
  [key: string]: unknown;
}

interface NormalizedRow {
  rowNumber: number;
  raw: RawRow;
  data: {
    accountNumber: string;
    borrowerName: string;
    phone: string;
    email: string | null;
    city: string;
    state: string;
    pincode: string;
    product: string;
    disbursedAmount: number;
    emiAmount: number;
    outstanding: number;
    overdueAmount: number;
    dpd: number;
    missedEmis: number;
    repaymentScore: number;
    contactability: number;
    recoveryHistory: number;
    branchCode: string;
    language: string;
    openedAt: Date | null;
    lastPaymentAt: Date | null;
  };
  errors: { field?: string; message: string }[];
  duplicateInFile: boolean;
  existing: boolean;
}

function toNumber(value: unknown) {
  if (typeof value === "number") return value;
  const cleaned = String(value ?? "").replace(/[₹,\s]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function toDate(value: unknown) {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeRows(rows: RawRow[], mapping: Record<string, string>, branchCodes: Set<string>) {
  const seen = new Set<string>();
  return rows.map<NormalizedRow>((raw, index) => {
    const get = (key: string) => (mapping[key] ? raw[mapping[key]] : undefined);
    const errors: { field?: string; message: string }[] = [];

    const accountNumber = String(get("account_number") ?? "").replace(/\s+/g, "");
    const borrowerName = String(get("borrower_name") ?? "").trim();
    const phone = String(get("phone") ?? "").replace(/\D/g, "");
    const city = String(get("city") ?? "").trim();
    const state = String(get("state") ?? "").trim();
    const pincode = String(get("pincode") ?? "").replace(/\D/g, "");
    const product = String(get("product") ?? "").trim();
    const branchCode = String(get("branch_code") ?? "").trim().toUpperCase();

    if (!accountNumber) errors.push({ field: "account_number", message: "Account number is required." });
    if (!borrowerName) errors.push({ field: "borrower_name", message: "Borrower name is required." });
    if (phone.length !== 10) errors.push({ field: "phone", message: "Phone must contain 10 digits." });
    if (!city) errors.push({ field: "city", message: "City is required." });
    if (!state) errors.push({ field: "state", message: "State is required." });
    if (pincode.length !== 6) errors.push({ field: "pincode", message: "PIN code must contain 6 digits." });
    if (!product) errors.push({ field: "product", message: "Product is required." });
    if (!branchCode) errors.push({ field: "branch_code", message: "Branch code is required." });
    else if (!branchCodes.has(branchCode)) errors.push({ field: "branch_code", message: `Unknown branch code '${branchCode}'.` });

    const disbursedAmount = toNumber(get("disbursed_amount"));
    const emiAmount = toNumber(get("emi_amount"));
    const outstanding = toNumber(get("outstanding"));
    const overdueAmount = toNumber(get("overdue_amount"));
    const dpd = toNumber(get("dpd"));
    const missedEmis = toNumber(get("missed_emis"));
    const repaymentScore = toNumber(get("repayment_score"));
    const contactability = toNumber(get("contactability"));
    const recoveryHistory = toNumber(get("recovery_history"));

    const numericChecks: [string, number, string][] = [
      ["disbursed_amount", disbursedAmount, "Disbursed amount"],
      ["emi_amount", emiAmount, "EMI amount"],
      ["outstanding", outstanding, "Outstanding"],
      ["overdue_amount", overdueAmount, "Overdue amount"],
      ["dpd", dpd, "DPD"],
      ["missed_emis", missedEmis, "Missed EMIs"],
      ["repayment_score", repaymentScore, "Repayment score"],
      ["contactability", contactability, "Contactability"],
      ["recovery_history", recoveryHistory, "Recovery history"],
    ];
    for (const [field, value, label] of numericChecks) {
      if (!Number.isFinite(value) || value < 0) errors.push({ field, message: `${label} must be a non-negative number.` });
    }
    if (Number.isFinite(overdueAmount) && Number.isFinite(outstanding) && overdueAmount > outstanding) {
      errors.push({ field: "overdue_amount", message: "Overdue amount cannot exceed outstanding." });
    }
    for (const [field, value, label] of [
      ["repayment_score", repaymentScore, "Repayment score"],
      ["contactability", contactability, "Contactability"],
      ["recovery_history", recoveryHistory, "Recovery history"],
    ] as [string, number, string][]) {
      if (Number.isFinite(value) && (value < 0 || value > 100)) {
        errors.push({ field, message: `${label} must be between 0 and 100.` });
      }
    }

    const duplicateInFile = seen.has(accountNumber);
    if (accountNumber) seen.add(accountNumber);

    return {
      rowNumber: index + 2,
      raw,
      data: {
        accountNumber,
        borrowerName,
        phone,
        email: String(get("email") ?? "").trim() || null,
        city,
        state,
        pincode,
        product,
        disbursedAmount,
        emiAmount,
        outstanding,
        overdueAmount,
        dpd,
        missedEmis,
        repaymentScore,
        contactability,
        recoveryHistory,
        branchCode,
        language: String(get("language") ?? "").trim() || "hi-IN",
        openedAt: toDate(get("opened_at")),
        lastPaymentAt: toDate(get("last_payment_at")),
      },
      errors,
      duplicateInFile,
      existing: false,
    };
  });
}

export async function validateImport(
  input: {
    portfolioId: string;
    fileName: string;
    mapping: Record<string, string>;
    rows: RawRow[];
  },
  user: SessionUser
) {
  assertPermission(user, "imports.run");
  if (!input.rows.length) throw new ApiError(422, "The file has no data rows.", "EMPTY_FILE");
  if (input.rows.length > 2000) throw new ApiError(422, "Import is limited to 2,000 rows per file.", "TOO_LARGE");

  const portfolio = await db.portfolio.findUnique({ where: { id: input.portfolioId } });
  if (!portfolio) throw new NotFoundError("Portfolio not found.");
  const branches = await db.branch.findMany({ where: branchScope(user), select: { code: true, id: true } });
  const branchCodes = new Set(branches.map((b) => b.code.toUpperCase()));

  const missing = IMPORT_FIELDS.filter((field) => field.required && !input.mapping[field.key]);
  if (missing.length) {
    throw new ApiError(422, `Map all required columns: ${missing.map((m) => m.label).join(", ")}.`, "MISSING_MAPPING");
  }

  const normalized = normalizeRows(input.rows, input.mapping, branchCodes);
  const hashes = normalized
    .filter((row) => !row.errors.length && !row.duplicateInFile)
    .map((row) => hashAccountNumber(portfolio.code, row.data.accountNumber));
  const existing = await db.loanAccount.findMany({
    where: { accountNumberHash: { in: hashes } },
    select: { accountNumberHash: true },
  });
  const existingSet = new Set(existing.map((e) => e.accountNumberHash));
  for (const row of normalized) {
    const hash = hashAccountNumber(portfolio.code, row.data.accountNumber);
    row.existing = existingSet.has(hash);
  }

  const errorRows = normalized.filter((row) => row.errors.length > 0 || row.duplicateInFile);
  const duplicates = normalized.filter((row) => !row.errors.length && (row.existing || row.duplicateInFile));
  const validRows = normalized.filter((row) => !row.errors.length && !row.duplicateInFile);

  const job = await db.importJob.create({
    data: {
      fileName: input.fileName,
      portfolioId: portfolio.id,
      uploadedById: user.id,
      status: "VALIDATED",
      totalRows: input.rows.length,
      validRows: validRows.length,
      duplicateRows: duplicates.length,
      errorRows: errorRows.length,
      mapping: JSON.stringify(input.mapping),
      rowsPayload: JSON.stringify(normalized),
    },
  });

  if (errorRows.length) {
    await db.importError.createMany({
      data: errorRows.map((row) => ({
        importJobId: job.id,
        rowNumber: row.rowNumber,
        field: row.errors[0]?.field ?? (row.duplicateInFile ? "account_number" : null),
        message: row.errors[0]?.message ?? "Duplicate account number within the same file.",
        rawRow: JSON.stringify(row.raw),
      })),
    });
  }

  await recordAudit({
    actor: user,
    action: "ACCOUNT_IMPORTED",
    entityType: "ImportJob",
    entityId: job.id,
    next: {
      phase: "VALIDATED",
      fileName: input.fileName,
      totalRows: input.rows.length,
      validRows: validRows.length,
      errorRows: errorRows.length,
      duplicates: duplicates.length,
    },
    source: "WEB_APP",
  });

  return {
    jobId: job.id,
    summary: {
      total: input.rows.length,
      valid: validRows.length,
      newAccounts: validRows.filter((row) => !row.existing).length,
      updates: validRows.filter((row) => row.existing).length,
      duplicates: duplicates.length,
      errors: errorRows.length,
    },
    preview: validRows.slice(0, 8).map((row) => ({
      rowNumber: row.rowNumber,
      account: maskAccountNumber(row.data.accountNumber),
      borrower: row.data.borrowerName,
      city: row.data.city,
      outstanding: row.data.outstanding,
      dpd: row.data.dpd,
      action: row.existing ? "UPDATE" : "CREATE",
    })),
    errors: errorRows.slice(0, 30).map((row) => ({
      rowNumber: row.rowNumber,
      field: row.errors[0]?.field ?? "account_number",
      message: row.errors[0]?.message ?? "Duplicate account number within the file.",
    })),
  };
}

export async function commitImport(jobId: string, user: SessionUser) {
  assertPermission(user, "imports.run");
  const job = await db.importJob.findUnique({
    where: { id: jobId },
    include: { portfolio: true },
  });
  if (!job) throw new NotFoundError("Import job not found.");
  if (job.status === "COMPLETED") throw new ConflictError("This import has already been committed.");
  if (!job.rowsPayload) throw new ConflictError("Import payload is missing.");

  const rows = JSON.parse(job.rowsPayload) as NormalizedRow[];
  const branches = await db.branch.findMany({ where: branchScope(user) });
  const branchByCode = new Map(branches.map((b) => [b.code.toUpperCase(), b]));

  const agents = await db.agent.findMany({
    include: { territories: true, cases: { where: { status: { notIn: ["PAID", "CLOSED"] } }, select: { id: true } } },
  });
  const candidates: AgentCandidate[] = agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    branchId: agent.branchId,
    branchCode: branches.find((b) => b.id === agent.branchId)?.code ?? "",
    pincodes: agent.territories.map((t) => t.pincode),
    cities: [...new Set(agent.territories.map((t) => t.city))],
    capacity: agent.capacity,
    workload: agent.cases.length,
    rating: agent.rating,
    status: agent.status,
  }));

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let assigned = 0;
  let caseSeq = await db.overdueCase.count();

  for (const row of rows) {
    if (row.errors.length || row.duplicateInFile) {
      skipped += 1;
      continue;
    }
    const branch = branchByCode.get(row.data.branchCode.toUpperCase());
    if (!branch) {
      skipped += 1;
      continue;
    }
    const hash = hashAccountNumber(job.portfolio.code, row.data.accountNumber);
    const existing = await db.loanAccount.findUnique({
      where: { accountNumberHash: hash },
      include: { case: true },
    });

    if (existing) {
      await db.$transaction(async (tx) => {
        await tx.loanAccount.update({
          where: { id: existing.id },
          data: {
            outstanding: row.data.outstanding,
            overdueAmount: row.data.overdueAmount,
            dpd: row.data.dpd,
            missedEmis: row.data.missedEmis,
            repaymentScore: row.data.repaymentScore,
            contactability: row.data.contactability,
            recoveryHistory: row.data.recoveryHistory,
            emiAmount: row.data.emiAmount,
          },
        });
        if (existing.case) {
          await tx.overdueCase.update({
            where: { id: existing.case.id },
            data: {
              currentOutstanding: row.data.outstanding,
              overdueAmount: row.data.overdueAmount,
              lastActivityAt: new Date(),
              version: { increment: 1 },
            },
          });
        }
      });
      if (existing.case) await recalculateRisk(existing.case.id, user);
      await recordAudit({
        actor: user,
        action: "ACCOUNT_IMPORTED",
        entityType: "LoanAccount",
        entityId: existing.id,
        caseId: existing.case?.id,
        prev: { outstanding: existing.outstanding, dpd: existing.dpd },
        next: { outstanding: row.data.outstanding, dpd: row.data.dpd, mode: "UPDATE_EXISTING" },
        source: "IMPORT",
      });
      updated += 1;
      continue;
    }

    const borrower = await db.borrower.create({
      data: {
        name: row.data.borrowerName,
        phoneMasked: maskPhone(row.data.phone),
        phoneEnc: encryptSensitive(row.data.phone),
        email: row.data.email,
        city: row.data.city,
        state: row.data.state,
        pincode: row.data.pincode,
        language: row.data.language,
      },
    });
    await db.communicationPreference.create({ data: { borrowerId: borrower.id } });

    const account = await db.loanAccount.create({
      data: {
        accountNumberMasked: maskAccountNumber(row.data.accountNumber),
        accountNumberHash: hash,
        borrowerId: borrower.id,
        portfolioId: job.portfolioId,
        branchId: branch.id,
        product: row.data.product,
        disbursedAmount: row.data.disbursedAmount,
        emiAmount: row.data.emiAmount,
        outstanding: row.data.outstanding,
        overdueAmount: row.data.overdueAmount,
        dpd: row.data.dpd,
        missedEmis: row.data.missedEmis,
        repaymentScore: row.data.repaymentScore,
        contactability: row.data.contactability,
        recoveryHistory: row.data.recoveryHistory,
        lastPaymentAt: row.data.lastPaymentAt,
        openedAt: row.data.openedAt ?? new Date(),
      },
    });

    caseSeq += 1;
    const caseCode = `RIQ-${new Date().getFullYear()}-${String(caseSeq).padStart(4, "0")}`;
    const risk = scoreRisk({
      dpd: row.data.dpd,
      outstanding: row.data.outstanding,
      overdueAmount: row.data.overdueAmount,
      emiAmount: row.data.emiAmount,
      missedEmis: row.data.missedEmis,
      repaymentScore: row.data.repaymentScore,
      ptpFulfilmentScore: 55,
      contactability: row.data.contactability,
      recoveryHistory: row.data.recoveryHistory,
    });
    const decision = recommendChannel(risk, {
      consent: true,
      optOut: false,
      contactability: row.data.contactability,
    });

    let agentId: string | null = null;
    if (decision.channel === "FIELD" && (risk.category === "HIGH" || risk.category === "CRITICAL")) {
      const ranked = rankAgentsForCase(
        { pincode: row.data.pincode, city: row.data.city, branchId: branch.id, riskCategory: risk.category },
        candidates
      );
      const best = ranked.find((r) => r.available);
      if (best) {
        agentId = best.agent.id;
        assigned += 1;
      }
    }

    const overdueCase = await db.overdueCase.create({
      data: {
        caseCode,
        loanAccountId: account.id,
        borrowerId: borrower.id,
        portfolioId: job.portfolioId,
        branchId: branch.id,
        status: agentId ? "ASSIGNED" : "UNASSIGNED",
        channel: decision.channel,
        channelReason: decision.reason,
        priority: risk.category,
        riskScore: risk.score,
        riskCategory: risk.category,
        assignedAgentId: agentId,
        assignedAt: agentId ? new Date() : null,
        nextActionAt: new Date(Date.now() + 86_400_000),
        lastActivityAt: new Date(),
        currentOutstanding: row.data.outstanding,
        overdueAmount: row.data.overdueAmount,
        openedAt: new Date(),
      },
    });

    const riskRecord = await db.riskScore.create({
      data: {
        caseId: overdueCase.id,
        score: risk.score,
        category: risk.category,
        explanation: risk.explanation,
        ruleVersion: DEFAULT_RISK_RULES.version,
      },
    });
    await db.riskScoreFactor.createMany({
      data: risk.factors.map((factor) => ({
        riskScoreId: riskRecord.id,
        key: factor.key,
        label: factor.label,
        contribution: factor.contribution,
        weight: factor.weight,
        rawValue: factor.rawValue,
        direction: factor.direction,
      })),
    });
    await db.caseStatusHistory.create({
      data: {
        caseId: overdueCase.id,
        toStatus: agentId ? "ASSIGNED" : "UNASSIGNED",
        actorId: user.id,
        note: "Created by portfolio import.",
      },
    });
    if (agentId) {
      await db.agentAssignment.create({
        data: { caseId: overdueCase.id, agentId, assignedById: user.id, reason: "Auto-allocated by territory on import" },
      });
      const agent = agents.find((a) => a.id === agentId);
      if (agent?.userId) {
        await db.notification.create({
          data: {
            userId: agent.userId,
            title: "New case assigned",
            body: `${caseCode} · ${borrower.name} · ${risk.category} risk`,
            kind: "ASSIGNMENT",
            href: `/portfolio/${overdueCase.id}?tab=assignments`,
          },
        });
      }
    }
    await recordAudit({
      actor: user,
      action: "CASE_CREATED",
      entityType: "OverdueCase",
      entityId: overdueCase.id,
      caseId: overdueCase.id,
      next: { caseCode, channel: decision.channel, risk: risk.score, source: "IMPORT" },
      source: "IMPORT",
    });
    created += 1;
  }

  await db.importJob.update({
    where: { id: job.id },
    data: {
      status: "COMPLETED",
      validRows: created + updated,
      completedAt: new Date(),
      errorRows: skipped,
    },
  });
  await recordAudit({
    actor: user,
    action: "ACCOUNT_IMPORTED",
    entityType: "ImportJob",
    entityId: job.id,
    next: { phase: "COMMITTED", created, updated, skipped, assigned },
    source: "IMPORT",
  });

  return { created, updated, skipped, assigned };
}

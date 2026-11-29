import { randomUUID } from "node:crypto";
import { db } from "./db";
import type { SessionUser } from "./auth";
import { assertPermission, caseScope } from "./rbac";
import { ConflictError, NotFoundError } from "./errors";
import { recordAudit } from "./audit";
import { evaluateSendEligibility } from "./compliance";
import { gazettedHolidayOn, istDateLabel, nextWorkingDay } from "./holidays";
import { OPEN_CASE_STATUSES } from "./constants";
import { parseJson } from "./utils";

export async function createCampaign(
  input: {
    name: string;
    channel: string;
    templateId: string;
    portfolioId: string;
    dpdMin: number;
    dpdMax: number;
    risk: string[];
    scheduledAt?: Date;
  },
  user: SessionUser
) {
  assertPermission(user, "digital.createCampaign");
  if (input.dpdMin < 0 || input.dpdMax < input.dpdMin) {
    throw new ConflictError("DPD range is invalid.");
  }
  const template = await db.messageTemplate.findUnique({ where: { id: input.templateId } });
  if (!template) throw new NotFoundError("Template not found.");
  if (template.channel !== input.channel) {
    throw new ConflictError("The selected template belongs to a different channel.");
  }
  const portfolio = await db.portfolio.findUnique({ where: { id: input.portfolioId } });
  if (!portfolio) throw new NotFoundError("Portfolio not found.");

  const campaign = await db.digitalCampaign.create({
    data: {
      name: input.name,
      channel: input.channel,
      status: "DRAFT",
      portfolioId: input.portfolioId,
      audienceFilter: JSON.stringify({
        dpdMin: input.dpdMin,
        dpdMax: input.dpdMax,
        risk: input.risk,
      }),
      templateId: input.templateId,
      scheduledAt: input.scheduledAt ?? null,
      createdById: user.id,
    },
  });

  await recordAudit({
    actor: user,
    action: "CAMPAIGN_CREATED",
    entityType: "DigitalCampaign",
    entityId: campaign.id,
    next: { name: campaign.name, channel: campaign.channel, audience: parseJson(campaign.audienceFilter, {}) },
    source: "WEB_APP",
  });

  return campaign;
}

export async function approveCampaign(campaignId: string, user: SessionUser) {
  assertPermission(user, "digital.approveCampaign");
  const campaign = await db.digitalCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) throw new NotFoundError("Campaign not found.");
  if (campaign.status !== "DRAFT") throw new ConflictError("Only a draft campaign can be approved.");

  const updated = await db.digitalCampaign.update({
    where: { id: campaignId },
    data: { status: "SCHEDULED" },
  });
  await recordAudit({
    actor: user,
    action: "CAMPAIGN_APPROVED",
    entityType: "DigitalCampaign",
    entityId: campaignId,
    prev: { status: "DRAFT" },
    next: { status: "SCHEDULED" },
    source: "WEB_APP",
  });
  return updated;
}

export async function runCampaign(campaignId: string, user: SessionUser) {
  assertPermission(user, "digital.createCampaign");
  const campaign = await db.digitalCampaign.findUnique({
    where: { id: campaignId },
    include: { template: true },
  });
  if (!campaign) throw new NotFoundError("Campaign not found.");
  if (!["SCHEDULED", "RUNNING"].includes(campaign.status)) {
    throw new ConflictError("Approve the campaign before running it.");
  }
  const holiday = gazettedHolidayOn(new Date());
  if (holiday) {
    throw new ConflictError(
      `Today is ${holiday.name}, a gazetted public holiday. Digital sends are paused until ${istDateLabel(
        nextWorkingDay(new Date())
      )}.`
    );
  }
  const audience = parseJson<{ dpdMin: number; dpdMax: number; risk: string[] }>(campaign.audienceFilter, {
    dpdMin: 0,
    dpdMax: 10000,
    risk: [],
  });

  const cases = await db.overdueCase.findMany({
    where: {
      ...caseScope(user),
      portfolioId: campaign.portfolioId ?? undefined,
      status: { in: OPEN_CASE_STATUSES },
      channel: "DIGITAL",
      loanAccount: { dpd: { gte: audience.dpdMin, lte: audience.dpdMax } },
      ...(audience.risk.length ? { riskCategory: { in: audience.risk } } : {}),
    },
    include: {
      borrower: { include: { preferences: true } },
    },
    take: 250,
  });

  await db.digitalCampaign.update({ where: { id: campaignId }, data: { status: "RUNNING" } });

  let sent = 0;
  let delivered = 0;
  let failed = 0;
  let clicked = 0;
  const blocked: Record<string, number> = {};
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
  let cost = 0;

  for (const record of cases) {
    const prefs = record.borrower.preferences;
    const recentCount = await db.outboundMessage.count({
      where: {
        case: { borrowerId: record.borrowerId },
        createdAt: { gte: sevenDaysAgo },
        status: { not: "FAILED" },
      },
    });

    const eligibility = evaluateSendEligibility({
      consent: prefs?.consent ?? false,
      optOut: prefs?.optOut ?? true,
      quietStart: prefs?.quietStart ?? 20,
      quietEnd: prefs?.quietEnd ?? 9,
      maxPerWeek: prefs?.maxPerWeek ?? 3,
      messagesLast7Days: recentCount,
      now,
    });

    if (!eligibility.allowed) {
      blocked[eligibility.code] = (blocked[eligibility.code] ?? 0) + 1;
      continue;
    }

    const click = Math.random() < 0.28;
    const message = await db.outboundMessage.create({
      data: {
        campaignId,
        caseId: record.id,
        channel: campaign.channel,
        templateId: campaign.templateId,
        status: click ? "CLICKED" : "DELIVERED",
        providerRef: `sbx_${randomUUID().slice(0, 12)}`,
        sentAt: now,
        deliveredAt: now,
        clickedAt: click ? new Date(now.getTime() + 90_000) : null,
        cost: 0.35,
      },
    });
    cost += 0.35;
    sent += 1;
    delivered += 1;
    if (click) clicked += 1;

    await db.overdueCase.update({
      where: { id: record.id },
      data: { lastActivityAt: now },
    });
    await recordAudit({
      actor: user,
      action: "MESSAGE_SENT",
      entityType: "OutboundMessage",
      entityId: message.id,
      caseId: record.id,
      next: { campaign: campaign.name, channel: campaign.channel, status: message.status },
      source: "SANDBOX_PROVIDER",
    });
  }

  await db.digitalCampaign.update({
    where: { id: campaignId },
    data: {
      status: "COMPLETED",
      sentCount: { increment: sent },
      deliveredCount: { increment: delivered },
      failedCount: { increment: failed },
      clickedCount: { increment: clicked },
      cost: { increment: cost },
    },
  });

  await recordAudit({
    actor: user,
    action: "CAMPAIGN_APPROVED",
    entityType: "DigitalCampaign",
    entityId: campaignId,
    next: { phase: "RUN", sent, delivered, clicked, blocked },
    source: "SANDBOX_PROVIDER",
  });

  return {
    targeted: cases.length,
    sent,
    delivered,
    clicked,
    blocked,
    blockedReasons: Object.entries(blocked).map(([code, count]) => ({ code, count })),
  };
}

export async function createTemplate(
  input: { name: string; channel: string; language: string; body: string },
  user: SessionUser
) {
  assertPermission(user, "digital.createCampaign");
  const template = await db.messageTemplate.create({ data: input });
  await recordAudit({
    actor: user,
    action: "CAMPAIGN_CREATED",
    entityType: "MessageTemplate",
    entityId: template.id,
    next: { name: template.name, channel: template.channel, language: template.language },
    source: "WEB_APP",
  });
  return template;
}

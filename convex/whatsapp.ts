import { ConvexError, v } from "convex/values";
import { action, internalMutation, mutation, query } from "./_generated/server";
import { assertService } from "./lib/guard";

const inboundMessage = v.object({
  waMessageId: v.string(),
  from: v.string(),
  contactName: v.optional(v.string()),
  type: v.string(),
  text: v.optional(v.string()),
  timestamp: v.number(),
  phoneNumberId: v.optional(v.string()),
  wabaId: v.optional(v.string()),
  raw: v.string(),
});

const statusEvent = v.object({
  waMessageId: v.string(),
  status: v.string(),
  recipient: v.string(),
  timestamp: v.number(),
  phoneNumberId: v.optional(v.string()),
  error: v.optional(v.string()),
});

export const ingest = internalMutation({
  args: {
    messages: v.array(inboundMessage),
    statuses: v.array(statusEvent),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    let insertedMessages = 0;
    let insertedStatuses = 0;

    for (const message of args.messages) {
      const existing = await ctx.db
        .query("whatsappInboundMessages")
        .withIndex("by_wa_message", (q) => q.eq("waMessageId", message.waMessageId))
        .first();
      if (existing) continue;
      await ctx.db.insert("whatsappInboundMessages", {
        ...message,
        receivedAt: now,
      });
      insertedMessages += 1;
    }

    for (const status of args.statuses) {
      const existing = await ctx.db
        .query("whatsappStatusEvents")
        .withIndex("by_wa_message", (q) => q.eq("waMessageId", status.waMessageId))
        .filter((q) => q.eq(q.field("status"), status.status))
        .first();
      if (!existing) {
        await ctx.db.insert("whatsappStatusEvents", {
          ...status,
          receivedAt: now,
        });
        insertedStatuses += 1;
      }

      const outbound = await ctx.db
        .query("outboundMessages")
        .withIndex("by_provider_ref", (q) => q.eq("providerRef", status.waMessageId))
        .first();
      if (!outbound) continue;

      const normalized = status.status.toLowerCase();
      if (normalized === "failed") {
        await ctx.db.patch(outbound._id, {
          status: "FAILED",
          error: status.error ?? "WhatsApp delivery failed",
        });
      } else if (normalized === "delivered" || normalized === "read") {
        await ctx.db.patch(outbound._id, {
          status: "DELIVERED",
          deliveredAt: outbound.deliveredAt ?? status.timestamp,
        });
      } else if (normalized === "sent") {
        await ctx.db.patch(outbound._id, {
          status: outbound.status === "QUEUED" ? "SENT" : outbound.status,
          sentAt: outbound.sentAt ?? status.timestamp,
        });
      }
    }

    return { insertedMessages, insertedStatuses };
  },
});

export const recordConsent = mutation({
  args: {
    key: v.string(),
    borrowerId: v.id("borrowers"),
    status: v.union(v.literal("OPTED_IN"), v.literal("OPTED_OUT")),
    source: v.string(),
    evidence: v.optional(v.string()),
    phoneMasked: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertService(args.key);
    const id = await ctx.db.insert("whatsappConsents", {
      borrowerId: args.borrowerId,
      status: args.status,
      source: args.source,
      evidence: args.evidence,
      phoneMasked: args.phoneMasked,
      recordedAt: Date.now(),
    });
    return { id };
  },
});

export const consentForBorrower = query({
  args: { key: v.string(), borrowerId: v.id("borrowers") },
  handler: async (ctx, args) => {
    assertService(args.key);
    const rows = await ctx.db
      .query("whatsappConsents")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", args.borrowerId))
      .order("desc")
      .take(20);
    return rows;
  },
});

export const recentEvents = query({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    assertService(args.key);
    const [messages, statuses] = await Promise.all([
      ctx.db.query("whatsappInboundMessages").order("desc").take(20),
      ctx.db.query("whatsappStatusEvents").order("desc").take(20),
    ]);
    return { messages, statuses };
  },
});

/**
 * Administrator-only test send. Recipient and template come from the Convex
 * deployment's environment; the caller cannot choose an arbitrary number.
 */
export const sendTestTemplate = action({
  args: { key: v.string() },
  handler: async (_ctx, args) => {
    assertService(args.key);

    const token = process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const to = process.env.WHATSAPP_TEST_TO ?? "";

    const missing = [
      !token && "WHATSAPP_TOKEN",
      !phoneNumberId && "WHATSAPP_PHONE_NUMBER_ID",
      !to && "WHATSAPP_TEST_TO",
    ].filter(Boolean);
    if (missing.length || !to) {
      throw new ConvexError(`WhatsApp test is not configured. Missing: ${missing.join(", ")}.`);
    }

    const template = process.env.WHATSAPP_TEMPLATE_NAME ?? "hello_world";
    const language = process.env.WHATSAPP_TEMPLATE_LANG ?? "en_US";
    const params = (process.env.WHATSAPP_TEMPLATE_PARAMS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    const body = {
      messaging_product: "whatsapp",
      to: to.replace(/\D/g, ""),
      type: "template",
      template: {
        name: template,
        language: { code: language },
        ...(params.length
          ? {
              components: [
                {
                  type: "body",
                  parameters: params.map((text) => ({ type: "text", text })),
                },
              ],
            }
          : {}),
      },
    };

    const response = await fetch(`https://graph.facebook.com/v23.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as
      | { messages?: { id?: string }[]; error?: { message?: string; code?: number } }
      | null;

    if (!response.ok) {
      throw new ConvexError(
        `Meta rejected the test message (${response.status}): ${payload?.error?.message ?? "unknown error"}`
      );
    }

    return {
      accepted: true,
      messageId: payload?.messages?.[0]?.id ?? null,
      template,
      language,
      toMasked: `••••${to.replace(/\D/g, "").slice(-4)}`,
    };
  },
});

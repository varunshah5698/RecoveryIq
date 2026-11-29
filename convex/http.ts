import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

function rawHeader(value: string | null) {
  return value?.trim() || null;
}

/** Meta signs the raw body with HMAC-SHA256 using the app secret. */
async function verifySignature(rawBody: string, header: string | null, secret: string) {
  if (!header?.startsWith("sha256=")) return false;
  const provided = header.slice("sha256=".length).toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(provided)) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody))
  );
  const expected = Array.from(signature)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  if (expected.length !== provided.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ provided.charCodeAt(index);
  }
  return difference === 0;
}

function normalizeTimestamp(value: unknown) {
  const seconds = Number(value);
  return Number.isFinite(seconds) ? seconds * 1000 : Date.now();
}

function errorText(errors: unknown) {
  if (!Array.isArray(errors) || !errors.length) return undefined;
  const first = errors[0] as { title?: string; message?: string };
  return first?.title ?? first?.message;
}

// Meta WhatsApp webhook verification.
// GET /api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
http.route({
  path: "/api/webhooks/whatsapp",
  method: "GET",
  handler: httpAction(async (_ctx, request) => {
    const url = new URL(request.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const expected = process.env.WHATSAPP_VERIFY_TOKEN;

    if (mode === "subscribe" && expected && token === expected && challenge) {
      return new Response(challenge, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    return new Response("Forbidden", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }),
});

// Meta event delivery. Signature verification is mandatory; an unconfigured
// secret fails closed instead of accepting unauthenticated events.
http.route({
  path: "/api/webhooks/whatsapp",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secret = process.env.WHATSAPP_APP_SECRET;
    if (!secret) {
      return new Response("Webhook app secret is not configured", { status: 503 });
    }

    const rawBody = await request.text();
    const signature = rawHeader(request.headers.get("x-hub-signature-256"));
    if (!(await verifySignature(rawBody, signature, secret))) {
      return new Response("Invalid signature", { status: 401 });
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    if (payload.object !== "whatsapp_business_account") {
      return new Response("ok", { status: 200 });
    }

    const messages: {
      waMessageId: string;
      from: string;
      contactName?: string;
      type: string;
      text?: string;
      timestamp: number;
      phoneNumberId?: string;
      wabaId?: string;
      raw: string;
    }[] = [];
    const statuses: {
      waMessageId: string;
      status: string;
      recipient: string;
      timestamp: number;
      phoneNumberId?: string;
      error?: string;
    }[] = [];

    const entries = Array.isArray(payload.entry) ? (payload.entry as Record<string, unknown>[]) : [];
    for (const entry of entries) {
      const wabaId = typeof entry.id === "string" ? entry.id : undefined;
      const changes = Array.isArray(entry.changes) ? (entry.changes as Record<string, unknown>[]) : [];

      for (const change of changes) {
        const value = (change.value ?? {}) as Record<string, unknown>;
        const metadata = (value.metadata ?? {}) as Record<string, unknown>;
        const phoneNumberId =
          typeof metadata.phone_number_id === "string" ? metadata.phone_number_id : undefined;
        const contacts = Array.isArray(value.contacts)
          ? (value.contacts as { wa_id?: string; profile?: { name?: string } }[])
          : [];
        const contactNames = new Map(
          contacts
            .filter((contact) => contact.wa_id)
            .map((contact) => [contact.wa_id as string, contact.profile?.name])
        );

        const inbound = Array.isArray(value.messages)
          ? (value.messages as Record<string, unknown>[])
          : [];
        for (const message of inbound) {
          const waMessageId = typeof message.id === "string" ? message.id : null;
          const from = typeof message.from === "string" ? message.from : null;
          if (!waMessageId || !from) continue;
          const text = (message.text as { body?: string } | undefined)?.body;
          messages.push({
            waMessageId,
            from,
            contactName: contactNames.get(from),
            type: typeof message.type === "string" ? message.type : "unknown",
            text: typeof text === "string" ? text : undefined,
            timestamp: normalizeTimestamp(message.timestamp),
            phoneNumberId,
            wabaId,
            raw: JSON.stringify(message),
          });
        }

        const deliveries = Array.isArray(value.statuses)
          ? (value.statuses as Record<string, unknown>[])
          : [];
        for (const status of deliveries) {
          const waMessageId = typeof status.id === "string" ? status.id : null;
          const recipient = typeof status.recipient_id === "string" ? status.recipient_id : null;
          if (!waMessageId || !recipient) continue;
          statuses.push({
            waMessageId,
            status: typeof status.status === "string" ? status.status : "unknown",
            recipient,
            timestamp: normalizeTimestamp(status.timestamp),
            phoneNumberId,
            error: errorText(status.errors),
          });
        }
      }
    }

    if (messages.length || statuses.length) {
      await ctx.runMutation(internal.whatsapp.ingest, { messages, statuses });
    }

    return new Response("ok", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }),
});

export default http;

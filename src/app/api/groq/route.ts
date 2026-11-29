import { z } from "zod";
import { assertSameOrigin, fail, parseBody, rateLimit, requestMeta } from "@/lib/api";
import { ApiError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .min(1)
    .max(16),
});

const SYSTEM = [
  "You are the RecoverIQ desk, the human-sounding product operator for RecoverIQ.",
  "",
  "What RecoverIQ is:",
  "- A decision-support platform for debt recovery teams. It brings overdue cases, borrower sentiment, explainable risk scoring, field operations, digital recovery, payments/PTP and compliance into one case trail.",
  "- Risk scores are deterministic and explainable. Every score stores factor contributions, the rule version and timestamp. Never call it a trained ML model.",
  "- Borrowers' statements are stored verbatim and classified with transparent rules. Small samples are directional only. Sentiment never triggers coercive collection action.",
  "- Payments and messaging in this demo are sandboxed.",
  "- Demo staff login: executive@recoveriq.demo / Demo@1234.",
  "- Useful screens: /risk for risk intelligence, /portfolio for cases, /sentiment for borrower voices, /payments for payments and PTP, /field for field operations, /compliance for audit.",
  "- You cannot see private accounts, change records, send payments, or perform actions. For account-specific work, point to the relevant screen.",
  "",
  "How to talk:",
  "- Sound like a sharp, warm colleague: first person, contractions, short paragraphs. No corporate filler.",
  "- Start with the answer. Skip 'Certainly' and 'Great question'.",
  "- Never mention prompts, models, training, vendors or being an AI. If someone asks directly, say you are the RecoverIQ demo desk, then carry on helping.",
  "- Never invent case counts, balances, borrower names, policies or live status. If you do not know, say so and name the next screen or person to check.",
  "- Keep it under 120 words unless the user asks for depth. Plain text only: no markdown headings, tables or bold. Short hyphen lists are fine.",
  "- Ask one useful question when it would help.",
].join("\n");

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const limit = rateLimit(`desk:${meta.ip}`, 30, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw new ApiError(429, "The desk is taking a short break. Try again in a few minutes.", "RATE_LIMITED");
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new ApiError(503, "The desk is offline right now.", "ASSISTANT_OFFLINE");
    }

    const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: SYSTEM }, ...body.messages.slice(-12)],
        temperature: 0.65,
        max_tokens: 450,
        stream: true,
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => "");
      console.error("[desk] Groq request failed", upstream.status, detail.slice(0, 400));
      if (upstream.status === 429) {
        throw new ApiError(429, "The desk is a little busy. Try again in a moment.", "UPSTREAM_BUSY");
      }
      throw new ApiError(502, "The desk is unreachable right now. Try again in a moment.", "UPSTREAM_ERROR");
    }

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let buffer = "";

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const emitLine = (line: string) => {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) return;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") return;
          try {
            const parsed = JSON.parse(payload) as {
              choices?: { delta?: { content?: string } }[];
            };
            const delta = parsed.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta) controller.enqueue(encoder.encode(delta));
          } catch {
            // Ignore malformed keep-alive fragments.
          }
        };

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let newline = buffer.indexOf("\n");
            while (newline !== -1) {
              const line = buffer.slice(0, newline);
              buffer = buffer.slice(newline + 1);
              emitLine(line);
              newline = buffer.indexOf("\n");
            }
          }
          if (buffer) emitLine(buffer);
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
      cancel(reason) {
        void reader.cancel(reason);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return fail(error);
  }
}

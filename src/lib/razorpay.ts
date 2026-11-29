import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "./errors";

const API_BASE = "https://api.razorpay.com/v1";

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
  method: string | null;
  captured: boolean;
}

function credentials() {
  const keyId = process.env.RAZORPAY_KEY_ID ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new ApiError(
      503,
      "Razorpay is not configured on this workspace. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the environment.",
      "GATEWAY_NOT_CONFIGURED"
    );
  }
  return { keyId, keySecret };
}

export function razorpayKeyId() {
  return process.env.RAZORPAY_KEY_ID ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? null;
}

async function gateway<T>(path: string, init?: RequestInit): Promise<T> {
  const { keyId, keySecret } = credentials();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new ApiError(502, "Could not reach Razorpay. Check the network and try again.", "GATEWAY_UNREACHABLE");
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: { description?: string; code?: string } })
    | null;

  if (!response.ok) {
    throw new ApiError(
      502,
      payload?.error?.description ?? "Razorpay rejected the request. Please try again.",
      payload?.error?.code ?? "GATEWAY_ERROR"
    );
  }
  if (!payload) throw new ApiError(502, "Razorpay returned an empty response.", "GATEWAY_ERROR");
  return payload;
}

export async function createRazorpayOrder(input: {
  amount: number;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const amountPaise = Math.round(input.amount * 100);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    throw new ApiError(422, "The repayment amount must be at least ₹1.", "INVALID_AMOUNT");
  }
  return gateway<RazorpayOrder>("/orders", {
    method: "POST",
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: input.receipt,
      payment_capture: 1,
      notes: input.notes ?? {},
    }),
  });
}

export async function fetchRazorpayPayment(paymentId: string) {
  return gateway<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
}

export async function captureRazorpayPayment(paymentId: string, amountPaise: number) {
  return gateway<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}/capture`, {
    method: "POST",
    body: JSON.stringify({ amount: amountPaise, currency: "INR" }),
  });
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Razorpay checkout returns razorpay_signature = HMAC_SHA256(order_id|payment_id, key_secret).
 * The signature is only trusted after this check, and the payment is then re-read from
 * the gateway so the browser cannot dictate the amount or status.
 */
export function verifyPaymentSignature(input: { orderId: string; paymentId: string; signature: string }) {
  const { keySecret } = credentials();
  const expected = createHmac("sha256", keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  return safeEqual(expected, input.signature);
}

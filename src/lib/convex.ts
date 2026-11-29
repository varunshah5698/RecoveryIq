import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";

let client: ConvexHttpClient | null = null;

export function convexClient() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) throw new Error("NEXT_PUBLIC_CONVEX_URL is not configured");
  client ??= new ConvexHttpClient(url);
  return client;
}

export function authBridgeKey() {
  const key = process.env.CONVEX_AUTH_KEY ?? process.env.SERVICE_KEY;
  if (!key) throw new Error("CONVEX_AUTH_KEY is not configured");
  return key;
}

export { api };

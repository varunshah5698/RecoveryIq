import { ConvexError } from "convex/values";

// Convex functions are reachable from the internet. The Next server is the only
// caller that holds this key, so untrusted callers cannot read or write tables
// directly. RBAC still happens in the Next layer where the session lives.
export function assertService(key: string) {
  const expected = process.env.CONVEX_AUTH_KEY;
  if (!expected) throw new Error("CONVEX_AUTH_KEY is not configured on the deployment");
  if (key !== expected) throw new ConvexError("unauthorized");
}

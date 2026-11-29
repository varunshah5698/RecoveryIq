import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { assertService } from "./lib/guard";
import { writeAudit } from "./lib/audit";

// Slice 1: identity. Passwords stay in bcryptjs on the Next side; these
// functions move rows. The four id-coupled tables keep their Prisma id in
// `legacyId` so the slices still on SQLite resolve the same ids.
// Both the {id} and {userId} call shapes are accepted while the callers settle.

const legacy = (doc: { legacyId?: string; _id: string }) => doc.legacyId ?? doc._id;

async function byLegacyId(ctx: { db: any }, id: string) {
  return (await ctx.db
    .query("users")
    .withIndex("by_legacy_id", (q: any) => q.eq("legacyId", id))
    .unique()) as Doc<"users"> | null;
}

async function byEmail(ctx: { db: any }, email: string) {
  return (await ctx.db
    .query("users")
    .withIndex("by_email", (q: any) => q.eq("email", email))
    .unique()) as Doc<"users"> | null;
}

async function loginRow(ctx: { db: any }, email: string) {
  const user = await byEmail(ctx, email);
  if (!user) return null;
  const [branch, agent, borrower] = await Promise.all([
    user.branchId ? ctx.db.get(user.branchId) : null,
    ctx.db.query("agents").withIndex("by_user", (q: any) => q.eq("userId", user._id)).unique(),
    user.borrowerId ? ctx.db.get(user.borrowerId) : null,
  ]);
  return {
    id: legacy(user),
    email: user.email,
    name: user.name,
    role: user.role,
    active: user.active,
    passwordHash: user.passwordHash,
    branchId: branch ? legacy(branch) : null,
    borrowerId: borrower ? legacy(borrower) : null,
    agentId: agent ? legacy(agent) : null,
  };
}

const loginArgs = { key: v.string(), email: v.string() };
const loginHandler = async (ctx: any, { key, email }: { key: string; email: string }) => {
  assertService(key);
  return loginRow(ctx, email);
};

export const loginLookup = query({ args: loginArgs, handler: loginHandler });
export const loginUser = query({ args: loginArgs, handler: loginHandler });

export const sessionUser = query({
  args: { key: v.string(), id: v.optional(v.string()), userId: v.optional(v.string()) },
  handler: async (ctx, { key, id, userId }) => {
    assertService(key);
    const user = await byLegacyId(ctx, (id ?? userId)!);
    if (!user) return null;
    const [branch, agent, borrower] = await Promise.all([
      user.branchId ? ctx.db.get(user.branchId) : null,
      ctx.db.query("agents").withIndex("by_user", (q) => q.eq("userId", user._id)).unique(),
      user.borrowerId ? ctx.db.get(user.borrowerId) : null,
    ]);
    return {
      id: legacy(user),
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      branchId: branch ? legacy(branch) : null,
      branchName: branch?.name ?? null,
      region: branch?.region ?? null,
      agentId: agent ? legacy(agent) : null,
      agentName: agent?.name ?? null,
      borrowerId: borrower ? legacy(borrower) : null,
    };
  },
});

export const recordLogin = mutation({
  args: {
    key: v.string(),
    userId: v.string(),
    role: v.optional(v.string()),
    ip: v.optional(v.string()),
    correlationId: v.optional(v.string()),
  },
  handler: async (ctx, { key, userId, role, ip, correlationId }) => {
    assertService(key);
    const user = await byLegacyId(ctx, userId);
    if (!user) return;
    await ctx.db.patch(user._id, { lastLoginAt: Date.now() });
    await writeAudit(ctx, {
      actor: { id: user._id, role: role ?? user.role },
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: userId,
      ip,
      correlationId,
    });
  },
});

export const touchLogin = mutation({
  args: { key: v.string(), userId: v.string() },
  handler: async (ctx, { key, userId }) => {
    assertService(key);
    const user = await byLegacyId(ctx, userId);
    if (user) await ctx.db.patch(user._id, { lastLoginAt: Date.now() });
  },
});

export const recordFailedLogin = mutation({
  args: {
    key: v.string(),
    userId: v.string(),
    role: v.optional(v.string()),
    ip: v.optional(v.string()),
    correlationId: v.optional(v.string()),
  },
  handler: async (ctx, { key, userId, role, ip, correlationId }) => {
    assertService(key);
    const user = await byLegacyId(ctx, userId);
    if (!user) return;
    await writeAudit(ctx, {
      actor: { id: user._id, role: role ?? user.role },
      action: "LOGIN_FAILED",
      entityType: "User",
      entityId: userId,
      ip,
      correlationId,
    });
  },
});

export const recordLogout = mutation({
  args: {
    key: v.string(),
    userId: v.string(),
    role: v.optional(v.string()),
    ip: v.optional(v.string()),
  },
  handler: async (ctx, { key, userId, role, ip }) => {
    assertService(key);
    const user = await byLegacyId(ctx, userId);
    if (!user) return;
    await writeAudit(ctx, {
      actor: { id: user._id, role: role ?? user.role },
      action: "LOGOUT",
      entityType: "User",
      entityId: userId,
      ip,
    });
  },
});

export const createResetToken = mutation({
  args: {
    key: v.string(),
    email: v.optional(v.string()),
    userId: v.optional(v.string()),
    tokenHash: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, { key, email, userId, tokenHash, expiresAt }) => {
    assertService(key);
    const user = email ? await byEmail(ctx, email) : userId ? await byLegacyId(ctx, userId) : null;
    if (!user) return null;
    await ctx.db.insert("passwordResetTokens", {
      userId: user._id,
      tokenHash,
      expiresAt,
      createdAt: Date.now(),
    });
    await writeAudit(ctx, {
      actor: { id: user._id, role: user.role },
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: legacy(user),
    });
    return { userId: legacy(user), role: user.role };
  },
});

export const resetTokenInfo = query({
  args: { key: v.string(), tokenHash: v.string() },
  handler: async (ctx, { key, tokenHash }) => {
    assertService(key);
    const record = await ctx.db
      .query("passwordResetTokens")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique();
    if (!record) return null;
    const user = await ctx.db.get(record.userId);
    return {
      id: record._id,
      userId: user ? legacy(user) : "",
      usedAt: record.usedAt ?? null,
      expiresAt: record.expiresAt,
      role: user?.role ?? "BORROWER",
    };
  },
});

export const completePasswordReset = mutation({
  args: {
    key: v.string(),
    tokenId: v.id("passwordResetTokens"),
    userId: v.string(),
    passwordHash: v.string(),
    ip: v.optional(v.string()),
  },
  handler: async (ctx, { key, tokenId, userId, passwordHash, ip }) => {
    assertService(key);
    const user = await byLegacyId(ctx, userId);
    if (!user) return null;
    await ctx.db.patch(user._id, { passwordHash, updatedAt: Date.now() });
    await ctx.db.patch(tokenId, { usedAt: Date.now() });
    await writeAudit(ctx, {
      actor: { id: user._id, role: user.role },
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: userId,
      ip,
    });
    return { userId, role: user.role };
  },
});

export const consumeResetToken = mutation({
  args: { key: v.string(), tokenHash: v.string(), passwordHash: v.string() },
  handler: async (ctx, { key, tokenHash, passwordHash }) => {
    assertService(key);
    const record = await ctx.db
      .query("passwordResetTokens")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique();
    if (!record || record.usedAt || record.expiresAt < Date.now()) return null;
    const user = await ctx.db.get(record.userId);
    if (!user) return null;
    await ctx.db.patch(user._id, { passwordHash, updatedAt: Date.now() });
    await ctx.db.patch(record._id, { usedAt: Date.now() });
    return { userId: legacy(user), role: user.role };
  },
});

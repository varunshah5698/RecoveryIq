import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { assertService } from "./lib/guard";

// Slice 1: identity. Passwords stay in bcryptjs on the Next side; these
// functions move rows. The four id-coupled tables keep their Prisma id in
// `legacyId` so the rest of the app (still on SQLite) sees stable ids.

const legacy = (doc: { legacyId?: string; _id: string }) => doc.legacyId ?? doc._id;

export const loginUser = query({
  args: { key: v.string(), email: v.string() },
  handler: async (ctx, { key, email }) => {
    assertService(key);
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!user) return null;
    const [branch, agent, borrower] = await Promise.all([
      user.branchId ? ctx.db.get(user.branchId) : null,
      ctx.db
        .query("agents")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .unique(),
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
  },
});

export const sessionUser = query({
  args: { key: v.string(), userId: v.string() },
  handler: async (ctx, { key, userId }) => {
    assertService(key);
    const user = (await ctx.db
      .query("users")
      .withIndex("by_legacy_id", (q) => q.eq("legacyId", userId))
      .unique()) as Doc<"users"> | null;
    if (!user) return null;
    const [branch, agent, borrower] = await Promise.all([
      user.branchId ? ctx.db.get(user.branchId) : null,
      ctx.db
        .query("agents")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .unique(),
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

export const touchLogin = mutation({
  args: { key: v.string(), userId: v.string() },
  handler: async (ctx, { key, userId }) => {
    assertService(key);
    const user = (await ctx.db
      .query("users")
      .withIndex("by_legacy_id", (q) => q.eq("legacyId", userId))
      .unique()) as Doc<"users"> | null;
    if (user) await ctx.db.patch(user._id, { lastLoginAt: Date.now() });
  },
});

export const createResetToken = mutation({
  args: { key: v.string(), email: v.string(), tokenHash: v.string(), expiresAt: v.number() },
  handler: async (ctx, { key, email, tokenHash, expiresAt }) => {
    assertService(key);
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!user) return null;
    await ctx.db.insert("passwordResetTokens", {
      userId: user._id,
      tokenHash,
      expiresAt,
      createdAt: Date.now(),
    });
    return { userId: legacy(user), role: user.role };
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

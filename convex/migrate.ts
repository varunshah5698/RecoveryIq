import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// One-off bridge for the Prisma -> Convex copy. Public functions are reachable by
// anyone who has the deployment URL, so every call must present MIGRATION_KEY
// (set with `npx convex env set MIGRATION_KEY ...`). Delete this file once the
// cutover is done.
function assertKey(key: string) {
  const expected = process.env.MIGRATION_KEY;
  if (!expected || key !== expected) throw new Error("unauthorized");
}

export const insertBatch = mutation({
  args: { key: v.string(), table: v.string(), docs: v.array(v.any()) },
  handler: async (ctx, { key, table, docs }) => {
    assertKey(key);
    const ids: string[] = [];
    for (const doc of docs) {
      const clean = { ...doc };
      delete clean._id;
      delete clean._creationTime;
      ids.push(await (ctx.db.insert as any)(table, clean));
    }
    return ids;
  },
});

export const clearTable = mutation({
  args: { key: v.string(), table: v.string() },
  handler: async (ctx, { key, table }) => {
    assertKey(key);
    let deleted = 0;
    for (;;) {
      const rows = await (ctx.db.query as any)(table).take(500);
      if (rows.length === 0) break;
      for (const row of rows) {
        await ctx.db.delete(row._id);
        deleted += 1;
      }
    }
    return deleted;
  },
});

export const countRows = query({
  args: { table: v.string() },
  handler: async (ctx, { table }) => {
    const rows = await (ctx.db.query as any)(table).collect();
    return rows.length as number;
  },
});

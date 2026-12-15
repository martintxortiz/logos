import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const MAX_NAME_LENGTH = 80;

export const hasAny = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return false;
    const first = await ctx.db
      .query("programs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    return first !== null;
  },
});

export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("programs"),
      _creationTime: v.number(),
      name: v.string(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("programs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return rows.map(({ _id, _creationTime, name }) => ({
      _id,
      _creationTime,
      name,
    }));
  },
});

export const create = mutation({
  args: { name: v.string() },
  returns: v.id("programs"),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new Error("Not authenticated.");
    }
    const name = args.name.trim();
    if (!name) {
      throw new Error("Program name is required.");
    }
    if (name.length > MAX_NAME_LENGTH) {
      throw new Error(`Program name must be at most ${MAX_NAME_LENGTH} characters.`);
    }
    return await ctx.db.insert("programs", { userId, name });
  },
});

export const remove = mutation({
  args: { id: v.id("programs") },
  returns: v.object({ hasRemaining: v.boolean() }),
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new Error("Not authenticated.");
    }
    const program = await ctx.db.get("programs", id);
    if (program === null || program.userId !== userId) {
      throw new Error("Program not found.");
    }
    await ctx.db.delete("programs", id);
    const remaining = await ctx.db
      .query("programs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    return { hasRemaining: remaining !== null };
  },
});

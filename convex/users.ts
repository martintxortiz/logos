import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import { hashPassword } from "./password";

export const currentUser = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      id: v.id("users"),
      username: v.string(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    return { id: user._id, username: user.username };
  },
});

export const upsertUser = internalMutation({
  args: {
    username: v.string(),
    password: v.string(),
  },
  returns: v.id("users"),
  handler: async (ctx, { username, password }) => {
    const normalized = username.trim().toLowerCase();
    const passwordHash = await hashPassword(password);
    const existing = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", normalized))
      .unique();
    if (existing) {
      await ctx.db.patch("users", existing._id, { passwordHash });
      return existing._id;
    }
    return await ctx.db.insert("users", { username: normalized, passwordHash });
  },
});

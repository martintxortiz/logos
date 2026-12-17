import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireOwnedProgram, requireUserId, validateName } from "./lib";
import { deleteVehicle } from "./vehicles";

export const hasAny = query({
  args: {},
  returns: v.union(v.null(), v.boolean()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    return (await ctx.db.query("programs").withIndex("by_user", q => q.eq("userId", userId)).first()) !== null;
  },
});

export const list = query({
  args: {},
  returns: v.array(v.object({ _id: v.id("programs"), _creationTime: v.number(), name: v.string() })),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db.query("programs").withIndex("by_user", q => q.eq("userId", userId)).collect();
    return rows.map(({ _id, _creationTime, name }) => ({ _id, _creationTime, name }));
  },
});

export const create = mutation({
  args: { name: v.string() },
  returns: v.id("programs"),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    return await ctx.db.insert("programs", { userId, name: validateName(args.name, "Program") });
  },
});

export const rename = mutation({
  args: { id: v.id("programs"), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, name }) => {
    const program = await requireOwnedProgram(ctx, id);
    const validated = validateName(name, "Program");
    if (program.name !== validated) await ctx.db.patch("programs", id, { name: validated });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("programs") },
  returns: v.object({ hasRemaining: v.boolean() }),
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    await requireOwnedProgram(ctx, id, userId);
    const vehicles = await ctx.db.query("vehicles").withIndex("by_program", q => q.eq("programId", id)).collect();
    for (const vehicle of vehicles) await deleteVehicle(ctx, vehicle._id);
    await ctx.db.delete("programs", id);
    const remaining = await ctx.db.query("programs").withIndex("by_user", q => q.eq("userId", userId)).first();
    return { hasRemaining: remaining !== null };
  },
});

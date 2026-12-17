import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, internalMutation, query, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getOwnedProgram, requireOwnedProgram, requireOwnedVehicle, validateName } from "./lib";
import { vehicleCategoryValidator, vehicleFields, vehicleSpecsValidator } from "./schema";

const vehicleValidator = v.object({ _id: v.id("vehicles"), _creationTime: v.number(), ...vehicleFields });

export const list = query({
  args: { programId: v.id("programs") },
  returns: v.array(vehicleValidator),
  handler: async (ctx, { programId }) => {
    if (!(await getOwnedProgram(ctx, programId))) return [];
    const rows = await ctx.db.query("vehicles").withIndex("by_program", q => q.eq("programId", programId)).collect();
    return rows.map(({ _id, _creationTime, uuid, name, category, modifiedAt }) => ({
      _id, programId, _creationTime, uuid, name, category, modifiedAt,
    }));
  },
});

export const get = query({
  args: { programId: v.id("programs"), uuid: v.string() },
  returns: v.union(v.null(), vehicleValidator),
  handler: async (ctx, { programId, uuid }) => {
    if (!(await getOwnedProgram(ctx, programId))) return null;
    const row = await ctx.db.query("vehicles").withIndex("by_uuid", q => q.eq("uuid", uuid)).first();
    return row?.programId === programId ? row : null;
  },
});

export async function deleteVehicle(ctx: MutationCtx, vehicleId: Id<"vehicles">) {
  await ctx.db.delete("vehicles", vehicleId);
  await ctx.scheduler.runAfter(0, internal.assemblies.removeForDeletedVehicle, { vehicleId });
}

export const remove = mutation({
  args: { programId: v.id("programs"), id: v.id("vehicles") },
  returns: v.null(),
  handler: async (ctx, { programId, id }) => {
    await requireOwnedVehicle(ctx, programId, id);
    await deleteVehicle(ctx, id);
    return null;
  },
});

// shortcut: dev-only way to fill specs until configurations can be imported from KSP; replace with the import flow.
export const setSpecs = internalMutation({
  args: { uuid: v.string(), specs: vehicleSpecsValidator },
  returns: v.null(),
  handler: async (ctx, { uuid, specs }) => {
    const row = await ctx.db.query("vehicles").withIndex("by_uuid", q => q.eq("uuid", uuid)).first();
    if (row === null) throw new Error("Vehicle not found.");
    await ctx.db.patch("vehicles", row._id, { specs, modifiedAt: Date.now() });
    return null;
  },
});

export const create = mutation({
  args: { programId: v.id("programs"), name: v.string(), category: vehicleCategoryValidator },
  returns: v.string(),
  handler: async (ctx, args) => {
    await requireOwnedProgram(ctx, args.programId);
    const name = validateName(args.name, "Vehicle");

    const uuid = crypto.randomUUID();
    await ctx.db.insert("vehicles", {
      programId: args.programId,
      uuid,
      name,
      category: args.category,
      modifiedAt: Date.now(),
    });
    return uuid;
  },
});

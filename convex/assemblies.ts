import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { getOwnedProgram, getOwnedVehicle, requireOwnedVehicle, validateName } from "./lib";
import {
  assemblyFields,
  assemblyRepositoryValidator,
  assemblyScriptValidator,
  assemblySpecsValidator,
  assemblyStatusValidator,
  craftPartValidator,
  craftStatsValidator,
} from "./schema";

const { craftStats: _, craftParts: __, specs: ___, scripts: ____, repository: _____, ...assemblyListFields } = assemblyFields;
const craftUrlField = { craftUrl: v.union(v.string(), v.null()) };
const urlFields = { ...craftUrlField, schematicUrl: v.union(v.string(), v.null()) };
const assemblyListItem = v.object({ _id: v.id("assemblies"), _creationTime: v.number(), ...assemblyListFields, ...craftUrlField });
const assemblyDetail = v.object({ _id: v.id("assemblies"), _creationTime: v.number(), ...assemblyFields, ...urlFields });
const parent = { programId: v.id("programs"), vehicleId: v.id("vehicles") };

async function resolveStorageUrls(ctx: QueryCtx, row: Pick<Doc<"assemblies">, "craftStorageId" | "schematicStorageId">) {
  const [craftUrl, schematicUrl] = await Promise.all([
    row.craftStorageId ? ctx.storage.getUrl(row.craftStorageId) : null,
    row.schematicStorageId ? ctx.storage.getUrl(row.schematicStorageId) : null,
  ]);
  return { craftUrl, schematicUrl };
}

async function requireOwnedAssembly(ctx: MutationCtx, programId: Id<"programs">, vehicleId: Id<"vehicles">, id: Id<"assemblies">) {
  await requireOwnedVehicle(ctx, programId, vehicleId);
  const row = await ctx.db.get("assemblies", id);
  if (row?.vehicleId !== vehicleId) throw new ConvexError("Assembly not found.");
  return row;
}

async function deleteAssembly(ctx: MutationCtx, row: Pick<Doc<"assemblies">, "_id" | "craftStorageId" | "schematicStorageId">) {
  if (row.craftStorageId) await ctx.storage.delete(row.craftStorageId);
  if (row.schematicStorageId) await ctx.storage.delete(row.schematicStorageId);
  await ctx.db.delete("assemblies", row._id);
}

export const list = query({
  args: { ...parent, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(assemblyListItem),
  handler: async (ctx, { programId, vehicleId, paginationOpts }) => {
    if (!(await getOwnedVehicle(ctx, programId, vehicleId))) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    const result = await ctx.db.query("assemblies")
      .withIndex("by_vehicle", q => q.eq("vehicleId", vehicleId))
      .order("desc")
      .paginate({ ...paginationOpts, numItems: Math.min(paginationOpts.numItems, 200) });

    const page = await Promise.all(
      result.page.map(async ({ craftStats: _s, craftParts: _p, specs: _sp, scripts: _sc, repository: _r, ...row }) => ({
        ...row,
        craftUrl: row.craftStorageId ? await ctx.storage.getUrl(row.craftStorageId) : null,
      })),
    );
    return { ...result, page };
  },
});

export const get = query({
  args: { programId: v.id("programs"), vehicleUuid: v.string(), assemblyId: v.string() },
  returns: v.union(v.null(), assemblyDetail),
  handler: async (ctx, { programId, vehicleUuid, assemblyId }) => {
    if (!(await getOwnedProgram(ctx, programId))) return null;
    const vehicle = await ctx.db.query("vehicles").withIndex("by_uuid", q => q.eq("uuid", vehicleUuid)).first();
    if (!vehicle || vehicle.programId !== programId) return null;

    let row = await ctx.db.query("assemblies").withIndex("by_uuid", q => q.eq("uuid", assemblyId)).first();
    if (!row) {
      const normalized = ctx.db.normalizeId("assemblies", assemblyId);
      if (normalized) row = await ctx.db.get("assemblies", normalized);
    }
    if (!row || row.vehicleId !== vehicle._id) return null;

    return { ...row, ...(await resolveStorageUrls(ctx, row)) };
  },
});

export const generateUploadUrl = mutation({
  args: parent,
  returns: v.string(),
  handler: async (ctx, { programId, vehicleId }) => {
    await requireOwnedVehicle(ctx, programId, vehicleId);
    return ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: {
    ...parent,
    name: v.string(),
    status: assemblyStatusValidator,
    craftStorageId: v.optional(v.id("_storage")),
    craftFileName: v.optional(v.string()),
    craftSizeBytes: v.optional(v.number()),
    schematicStorageId: v.optional(v.id("_storage")),
    craftStats: v.optional(craftStatsValidator),
    craftParts: v.optional(v.array(craftPartValidator)),
  },
  returns: v.id("assemblies"),
  handler: async (
    ctx,
    { programId, vehicleId, name: rawName, status, craftStorageId, craftFileName, craftSizeBytes, schematicStorageId, craftStats, craftParts },
  ) => {
    await requireOwnedVehicle(ctx, programId, vehicleId);
    const name = validateName(rawName, "Assembly");
    const nameKey = name.toLowerCase();
    const existing = await ctx.db.query("assemblies")
      .withIndex("by_vehicle_name", q => q.eq("vehicleId", vehicleId).eq("nameKey", nameKey))
      .first();
    if (existing) throw new ConvexError("Choose a different assembly name.");

    if (craftStorageId && !(await ctx.db.system.get("_storage", craftStorageId))) {
      throw new ConvexError("Uploaded .craft file could not be verified. Try importing again.");
    }
    if (schematicStorageId && !(await ctx.db.system.get("_storage", schematicStorageId))) {
      throw new ConvexError("Uploaded schematic could not be verified. Try importing again.");
    }
    const trimmedFileName = craftFileName?.trim();
    if (trimmedFileName && trimmedFileName.length > 160) {
      throw new ConvexError("Craft filename is too long.");
    }
    if (craftParts && craftParts.length > 1000) {
      throw new ConvexError("Too many unique part entries.");
    }

    return ctx.db.insert("assemblies", {
      vehicleId,
      uuid: crypto.randomUUID(),
      name,
      nameKey,
      status,
      ...(craftStorageId ? { craftStorageId } : {}),
      ...(trimmedFileName ? { craftFileName: trimmedFileName } : {}),
      ...(craftSizeBytes !== undefined && Number.isFinite(craftSizeBytes) && craftSizeBytes >= 0
        ? { craftSizeBytes: Math.round(craftSizeBytes) }
        : {}),
      ...(schematicStorageId ? { schematicStorageId } : {}),
      ...(craftStats ? { craftStats } : {}),
      ...(craftParts ? { craftParts } : {}),
      modifiedAt: Date.now(),
    });
  },
});

export const syncCraftAnalysis = mutation({
  args: {
    ...parent,
    id: v.id("assemblies"),
    craftStats: craftStatsValidator,
    craftParts: v.array(craftPartValidator),
  },
  returns: v.null(),
  handler: async (ctx, { programId, vehicleId, id, craftStats, craftParts }) => {
    const row = await requireOwnedAssembly(ctx, programId, vehicleId, id);
    if (craftParts.length > 1000) throw new ConvexError("Too many unique part entries.");
    // Preserve mesh-derived height/diameter if the existing record has them and the non-mesh analysis doesn't improve them.
    const mergedStats = {
      ...craftStats,
      ...(row.craftStats?.height && !craftStats.height ? { height: row.craftStats.height } : {}),
      ...(row.craftStats?.diameter && !craftStats.diameter ? { diameter: row.craftStats.diameter } : {}),
    };
    await ctx.db.patch("assemblies", id, {
      craftStats: mergedStats,
      craftParts,
      modifiedAt: Date.now(),
    });
    return null;
  },
});

export const saveSpecs = mutation({
  args: {
    ...parent,
    id: v.id("assemblies"),
    specs: assemblySpecsValidator,
  },
  returns: v.null(),
  handler: async (ctx, { programId, vehicleId, id, specs }) => {
    await requireOwnedAssembly(ctx, programId, vehicleId, id);
    if (specs.partLabels && specs.partLabels.length > 1000) {
      throw new ConvexError("Too many part labels.");
    }
    if (specs.customFields && specs.customFields.length > 60) {
      throw new ConvexError("At most 60 custom specification fields are allowed.");
    }
    if ((specs.notes && specs.notes.length > 8000) || (specs.engineeringNotes && specs.engineeringNotes.length > 8000)) {
      throw new ConvexError("Notes must be 8,000 characters or fewer.");
    }
    await ctx.db.patch("assemblies", id, { specs, modifiedAt: Date.now() });
    return null;
  },
});

export const saveScripts = mutation({
  args: {
    ...parent,
    id: v.id("assemblies"),
    scripts: v.array(assemblyScriptValidator),
  },
  returns: v.null(),
  handler: async (ctx, { programId, vehicleId, id, scripts }) => {
    await requireOwnedAssembly(ctx, programId, vehicleId, id);
    if (scripts.length > 40) throw new ConvexError("At most 40 scripts per assembly are allowed.");
    let totalChars = 0;
    const cleaned = scripts.map(script => {
      const name = script.name.trim();
      if (!name || name.length > 120) throw new ConvexError("Script name must be 1 to 120 characters.");
      totalChars += script.content.length;
      return { ...script, name };
    });
    if (totalChars > 400_000) throw new ConvexError("Total script size exceeds 400 KB limit.");
    await ctx.db.patch("assemblies", id, { scripts: cleaned, modifiedAt: Date.now() });
    return null;
  },
});

export const saveRepository = mutation({
  args: {
    ...parent,
    id: v.id("assemblies"),
    repository: v.union(assemblyRepositoryValidator, v.null()),
  },
  returns: v.null(),
  handler: async (ctx, { programId, vehicleId, id, repository }) => {
    await requireOwnedAssembly(ctx, programId, vehicleId, id);
    if (repository === null) {
      await ctx.db.patch("assemblies", id, { repository: undefined, modifiedAt: Date.now() });
      return null;
    }
    const seg = /^[A-Za-z0-9_.-]+$/;
    if (!seg.test(repository.owner) || !seg.test(repository.repo) || !repository.url.startsWith("https://github.com/")) {
      throw new ConvexError("Enter a valid GitHub repository URL.");
    }
    if (repository.url.length > 400) throw new ConvexError("Repository URL is too long.");
    await ctx.db.patch("assemblies", id, { repository, modifiedAt: Date.now() });
    return null;
  },
});

export const setStatus = mutation({
  args: { ...parent, id: v.id("assemblies"), status: assemblyStatusValidator },
  returns: v.null(),
  handler: async (ctx, { programId, vehicleId, id, status }) => {
    const row = await requireOwnedAssembly(ctx, programId, vehicleId, id);
    if (row.status !== status) await ctx.db.patch("assemblies", id, { status, modifiedAt: Date.now() });
    return null;
  },
});

export const remove = mutation({
  args: { ...parent, id: v.id("assemblies") },
  returns: v.null(),
  handler: async (ctx, { programId, vehicleId, id }) => {
    await deleteAssembly(ctx, await requireOwnedAssembly(ctx, programId, vehicleId, id));
    return null;
  },
});

// The parent vehicle has already been removed. Clean up its assemblies and stored craft files in batches.
export const removeForDeletedVehicle = internalMutation({
  args: { vehicleId: v.id("vehicles") },
  returns: v.null(),
  handler: async (ctx, { vehicleId }) => {
    if (await ctx.db.get("vehicles", vehicleId)) return null;
    const rows = await ctx.db.query("assemblies")
      .withIndex("by_vehicle", q => q.eq("vehicleId", vehicleId)).take(200);
    for (const row of rows) await deleteAssembly(ctx, row);
    if (rows.length === 200) await ctx.scheduler.runAfter(0, internal.assemblies.removeForDeletedVehicle, { vehicleId });
    return null;
  },
});

export const backfillUuids = internalMutation({
  args: {},
  returns: v.number(),
  handler: async ctx => {
    const rows = await ctx.db.query("assemblies")
      .withIndex("by_uuid", q => q.eq("uuid", undefined)).take(100);
    for (const row of rows) await ctx.db.patch("assemblies", row._id, { uuid: crypto.randomUUID() });
    return rows.length;
  },
});

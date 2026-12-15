import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getOwnedProgram, requireOwnedProgram, requireUserId, validateName } from "./lib";
import { vehicleCategoryValidator } from "./schema";

const MAX_REFERENCE_ATTEMPTS = 32;

export function formatReferenceToken(value: number): string {
  return (value & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function randomReference(): string {
  const value = new Uint16Array(1);
  crypto.getRandomValues(value);
  return formatReferenceToken(value[0]);
}

export const list = query({
  args: { programId: v.id("programs") },
  returns: v.array(
    v.object({
      _id: v.id("vehicles"),
      _creationTime: v.number(),
      reference: v.string(),
      name: v.string(),
      category: vehicleCategoryValidator,
      modifiedAt: v.number(),
    }),
  ),
  handler: async (ctx, { programId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null || (await getOwnedProgram(ctx, programId, userId)) === null) return [];
    const rows = await ctx.db.query("vehicles").withIndex("by_program", q => q.eq("programId", programId)).collect();
    return rows.map(({ _id, _creationTime, reference, name, category, modifiedAt }) => ({
      _id, _creationTime, reference, name, category, modifiedAt,
    }));
  },
});

export const create = mutation({
  args: { programId: v.id("programs"), name: v.string(), category: vehicleCategoryValidator },
  returns: v.id("vehicles"),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await requireOwnedProgram(ctx, args.programId, userId);
    const name = validateName(args.name, "Vehicle");

    // shortcut: retries 32 random 16-bit draws; fine for small catalogs, switch to wider tokens if a program approaches 65k vehicles
    let reference: string | null = null;
    for (let attempt = 0; attempt < MAX_REFERENCE_ATTEMPTS; attempt++) {
      const candidate = randomReference();
      const existing = await ctx.db
        .query("vehicles")
        .withIndex("by_program_reference", q => q.eq("programId", args.programId).eq("reference", candidate))
        .first();
      if (existing === null) {
        reference = candidate;
        break;
      }
    }
    if (reference === null) throw new Error("Could not generate a unique vehicle reference.");

    return await ctx.db.insert("vehicles", {
      programId: args.programId,
      reference,
      name,
      category: args.category,
      modifiedAt: Date.now(),
    });
  },
});

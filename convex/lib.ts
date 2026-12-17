import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

const MAX_NAME_LENGTH = 80;

export async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("Not authenticated.");
  return userId;
}

export async function getOwnedProgram(ctx: QueryCtx | MutationCtx, programId: Id<"programs">, userId?: Id<"users"> | null) {
  const uid = userId === undefined ? await getAuthUserId(ctx) : userId;
  if (uid === null) return null;
  const program = await ctx.db.get("programs", programId);
  return program && program.userId === uid ? program : null;
}

export async function requireOwnedProgram(ctx: QueryCtx | MutationCtx, programId: Id<"programs">, userId?: Id<"users">) {
  const uid = userId ?? await requireUserId(ctx);
  const program = await getOwnedProgram(ctx, programId, uid);
  if (program === null) throw new ConvexError("Program not found.");
  return program;
}

export async function getOwnedVehicle(ctx: QueryCtx | MutationCtx, programId: Id<"programs">, vehicleId: Id<"vehicles">) {
  if (!(await getOwnedProgram(ctx, programId))) return null;
  const vehicle = await ctx.db.get("vehicles", vehicleId);
  return vehicle?.programId === programId ? vehicle : null;
}

export async function requireOwnedVehicle(ctx: MutationCtx, programId: Id<"programs">, vehicleId: Id<"vehicles">) {
  if (!(await getOwnedVehicle(ctx, programId, vehicleId))) throw new ConvexError("Vehicle not found.");
}

export function validateName(raw: string, label: string) {
  const name = raw.trim();
  if (!name) throw new ConvexError(`${label} name is required.`);
  if (name.length > MAX_NAME_LENGTH) throw new ConvexError(`${label} name must be at most ${MAX_NAME_LENGTH} characters.`);
  return name;
}

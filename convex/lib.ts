import { getAuthUserId } from "@convex-dev/auth/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export const MAX_NAME_LENGTH = 80;

export async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not authenticated.");
  return userId;
}

export async function getOwnedProgram(ctx: QueryCtx | MutationCtx, programId: Id<"programs">, userId: Id<"users">) {
  const program = await ctx.db.get("programs", programId);
  return program && program.userId === userId ? program : null;
}

export async function requireOwnedProgram(ctx: QueryCtx | MutationCtx, programId: Id<"programs">, userId: Id<"users">) {
  const program = await getOwnedProgram(ctx, programId, userId);
  if (program === null) throw new Error("Program not found.");
  return program;
}

export function validateName(raw: string, label: string) {
  const name = raw.trim();
  if (!name) throw new Error(`${label} name is required.`);
  if (name.length > MAX_NAME_LENGTH) throw new Error(`${label} name must be at most ${MAX_NAME_LENGTH} characters.`);
  return name;
}

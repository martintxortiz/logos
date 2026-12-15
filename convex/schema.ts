import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const vehicleCategoryValidator = v.union(
  v.literal("Rocket"),
  v.literal("Satellite"),
);

export default defineSchema({
  users: defineTable({
    username: v.string(),
    passwordHash: v.string(),
  }).index("by_username", ["username"]),
  programs: defineTable({
    userId: v.id("users"),
    name: v.string(),
  }).index("by_user", ["userId"]),
  vehicles: defineTable({
    programId: v.id("programs"),
    reference: v.string(),
    name: v.string(),
    category: vehicleCategoryValidator,
    modifiedAt: v.number(),
  })
    .index("by_program", ["programId"])
    .index("by_program_reference", ["programId", "reference"]),
});

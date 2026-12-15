import { setupConvexAuth } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { mutation } from "./_generated/server";
import { verifyPassword } from "./password";

const ACCESS_TOKEN_TTL_SECONDS = 60;
const SESSION_MAX_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

const auth = setupConvexAuth({
  component: components.auth,
  accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
  sessionMaxLifetimeSeconds: SESSION_MAX_LIFETIME_SECONDS,
  refreshInactivityTimeoutSeconds: SESSION_MAX_LIFETIME_SECONDS,
});
export const { signOut, refreshSession, isAuthenticated } = auth;

const signInResult = v.union(
  v.object({
    status: v.literal("complete"),
    tokens: v.object({
      accessToken: v.string(),
      refreshToken: v.string(),
      refreshTokenExpiresAt: v.number(),
      userId: v.string(),
    }),
  }),
  v.object({
    status: v.literal("error"),
    userError: v.union(
      v.object({ error: v.literal("USER_NOT_FOUND") }),
      v.object({ error: v.literal("INVALID_CREDENTIALS") }),
    ),
  }),
);

export const signInWithUsernamePassword = mutation({
  args: { username: v.string(), password: v.string() },
  returns: signInResult,
  handler: async (ctx, { username, password }) => {
    const normalized = username.trim().toLowerCase();
    const user = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", normalized))
      .unique();

    if (user === null) {
      return {
        status: "error" as const,
        userError: { error: "USER_NOT_FOUND" as const },
      };
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return {
        status: "error" as const,
        userError: { error: "INVALID_CREDENTIALS" as const },
      };
    }

    const tokens = await ctx.runMutation(
      components.auth.public._internal_dangerous_signIn,
      {
        claims: { method: "usernamePassword", profile: {} },
        componentPath: "auth",
        userId: user._id,
        accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
        sessionMaxLifetimeSeconds: SESSION_MAX_LIFETIME_SECONDS,
        refreshInactivityTimeoutSeconds: SESSION_MAX_LIFETIME_SECONDS,
      },
    );

    return { status: "complete" as const, tokens };
  },
});

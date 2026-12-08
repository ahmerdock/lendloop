import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  fail,
  getCurrentUser,
  requireAdmin,
  requireAdminQuery,
  requireUser,
} from "./lib/auth";

/** Called by the client once after sign-in to create or refresh the user row. */
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return { role: user.role };
  },
});

/** The signed-in user's own profile (null when signed out or not yet synced). */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});

/** Admin: everyone, with listing counts, for the "Trusted Lender" controls. */
export const listForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminQuery(ctx);
    const users = await ctx.db.query("users").take(500);
    return await Promise.all(
      users.map(async (u) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_owner", (q) => q.eq("ownerId", u._id))
          .collect();
        return {
          _id: u._id,
          name: u.name,
          email: u.email ?? null,
          role: u.role,
          trustedLender: u.trustedLender,
          activeListings: tools.filter((t) => t.removedAt === undefined).length,
        };
      }),
    );
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get("users", userId);
    if (!target) fail("NOT_FOUND", "User not found.");
    await ctx.db.patch("users", userId, { trustedLender: trusted });
  },
});

/**
 * Bootstrap or change a role. Internal on purpose: it cannot be called from the
 * browser, only from the Convex CLI or dashboard by someone with deploy access:
 *   npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
 * or by user id (from the Convex dashboard's users table):
 *   npx convex run users:setRole '{"userId":"<id>","role":"admin"}'
 */
export const setRole = internalMutation({
  args: {
    email: v.optional(v.string()),
    userId: v.optional(v.id("users")),
    role: v.union(v.literal("admin"), v.literal("user")),
  },
  handler: async (ctx, { email, userId, role }) => {
    const user = userId
      ? await ctx.db.get("users", userId)
      : email
        ? await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", email))
            .unique()
        : null;
    if (!user) {
      throw new Error(
        "No matching user. Sign in to the app once first, and pass email or userId.",
      );
    }
    await ctx.db.patch("users", user._id, { role });
    return `${user.name} is now ${role}`;
  },
});

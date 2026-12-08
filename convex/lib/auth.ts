import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

// Every permission check in LendLoop goes through these helpers. The UI hides buttons
// a user cannot use, but that is only a convenience: the rules are enforced here.

export type AppError =
  "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID" | "CONFLICT";

export function fail(code: AppError, message: string): never {
  // ConvexError data is sent to the client as-is, so keep messages user-safe.
  throw new ConvexError({ code, message });
}

/** Returns the signed-in user's row, or null if signed out or not yet synced. */
export async function getCurrentUser(
  ctx: QueryCtx,
): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
}

/**
 * For mutations: returns the signed-in user's row, creating it on first use and
 * refreshing name/email from the verified Clerk token. Role and trust flags are
 * never taken from the client.
 */
export async function requireUser(ctx: MutationCtx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) fail("UNAUTHENTICATED", "Please sign in first.");

  // These claims come from the Clerk session token (see README: Clerk setup step 4).
  const email = identity.email ?? undefined;
  const name =
    identity.givenName ??
    identity.name?.split(" ")[0] ??
    identity.nickname ??
    email?.split("@")[0] ??
    "Neighbour";

  const existing = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();

  if (existing) {
    if (existing.name !== name || existing.email !== email) {
      await ctx.db.patch("users", existing._id, { name, email });
      return { ...existing, name, email };
    }
    return existing;
  }

  const id = await ctx.db.insert("users", {
    tokenIdentifier: identity.tokenIdentifier,
    name,
    email,
    role: "user",
    trustedLender: false,
  });
  return (await ctx.db.get("users", id))!;
}

export async function requireAdmin(ctx: MutationCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") fail("FORBIDDEN", "Admins only.");
  return user;
}

/** Read-only variant for admin queries (queries cannot create the user row). */
export async function requireAdminQuery(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user) fail("UNAUTHENTICATED", "Please sign in first.");
  if (user.role !== "admin") fail("FORBIDDEN", "Admins only.");
  return user;
}

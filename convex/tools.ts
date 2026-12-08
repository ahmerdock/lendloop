import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { fail, getCurrentUser, requireUser } from "./lib/auth";
import { LIMITS } from "./lib/constants";
import { todayUtc } from "./lib/dates";
import { enqueueLoanEvent } from "./notifications";
import { categoryValidator, conditionValidator } from "./schema";

async function activeTools(ctx: QueryCtx) {
  // Listings that have not been removed. `removedAt` is unset on live rows.
  return await ctx.db
    .query("tools")
    .withIndex("by_removed", (q) => q.eq("removedAt", undefined))
    .order("desc")
    .take(500);
}

/**
 * Public landing page feed. Deliberately returns only name and category: no owner,
 * no description, no availability, so nothing about members leaks to signed-out
 * visitors.
 */
export const publicList = query({
  args: {},
  handler: async (ctx) => {
    const tools = await activeTools(ctx);
    return tools.map((t) => ({
      _id: t._id,
      name: t.name,
      category: t.category,
    }));
  },
});

export type Availability =
  | {
      state: "available";
      nextBooking: { startDate: string; endDate: string } | null;
    }
  | { state: "on_loan"; until: string; overdue: boolean };

/** Availability is derived from approved loans, never stored, so it cannot go stale. */
async function availabilityFor(
  ctx: QueryCtx,
  toolId: Id<"tools">,
): Promise<{
  availability: Availability;
  booked: { startDate: string; endDate: string }[];
}> {
  const today = todayUtc();
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();

  const booked = approved
    .map((l) => ({ startDate: l.startDate, endDate: l.endDate }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  // An approved loan that has started and not been marked returned means the tool is out,
  // even past its end date (that is the overdue case).
  const current = approved.find((l) => l.startDate <= today);
  if (current) {
    return {
      availability: {
        state: "on_loan",
        until: current.endDate,
        overdue: current.endDate < today,
      },
      booked,
    };
  }
  return {
    availability: { state: "available", nextBooking: booked[0] ?? null },
    booked,
  };
}

/** Signed-in catalogue: every live tool with availability. Owner shown by first name only. */
export const browse = query({
  args: { category: v.optional(categoryValidator) },
  handler: async (ctx, { category }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("UNAUTHENTICATED", "Please sign in first.");
    const me = await getCurrentUser(ctx);

    const tools = (await activeTools(ctx)).filter(
      (t) => !category || t.category === category,
    );
    return await Promise.all(
      tools.map(async (t) => {
        const owner = await ctx.db.get("users", t.ownerId);
        const { availability, booked } = await availabilityFor(ctx, t._id);
        return {
          _id: t._id,
          name: t.name,
          category: t.category,
          condition: t.condition,
          description: t.description,
          ownerName: owner?.name ?? "A neighbour",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: me !== null && t.ownerId === me._id,
          availability,
          booked,
        };
      }),
    );
  },
});

/** The signed-in user's own listings, including pending request counts. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .collect();
    return await Promise.all(
      tools
        .filter((t) => t.removedAt === undefined)
        .map(async (t) => {
          const pending = await ctx.db
            .query("loans")
            .withIndex("by_tool_status", (q) =>
              q.eq("toolId", t._id).eq("status", "pending"),
            )
            .collect();
          const { availability } = await availabilityFor(ctx, t._id);
          return {
            _id: t._id,
            name: t.name,
            category: t.category,
            condition: t.condition,
            description: t.description,
            pendingRequests: pending.length,
            availability,
          };
        }),
    );
  },
});

function cleanToolInput(input: { name: string; description: string }) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > LIMITS.toolName) {
    fail("INVALID", `Name must be 2 to ${LIMITS.toolName} characters.`);
  }
  if (description.length > LIMITS.description) {
    fail(
      "INVALID",
      `Description must be at most ${LIMITS.description} characters.`,
    );
  }
  return { name, description };
}

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

export const create = mutation({
  args: toolFields,
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const { name, description } = cleanToolInput(args);
    return await ctx.db.insert("tools", {
      ownerId: me._id,
      name,
      description,
      category: args.category,
      condition: args.condition,
    });
  },
});

async function loadLiveTool(
  ctx: QueryCtx,
  toolId: Id<"tools">,
): Promise<Doc<"tools">> {
  const tool = await ctx.db.get("tools", toolId);
  if (!tool || tool.removedAt !== undefined)
    fail("NOT_FOUND", "Tool not found.");
  return tool;
}

/** Owners only. Admins can remove listings but not rewrite someone else's. */
export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, { toolId, ...args }) => {
    const me = await requireUser(ctx);
    const tool = await loadLiveTool(ctx, toolId);
    if (tool.ownerId !== me._id)
      fail("FORBIDDEN", "You can only edit your own listings.");
    const { name, description } = cleanToolInput(args);
    await ctx.db.patch("tools", toolId, {
      name,
      description,
      category: args.category,
      condition: args.condition,
    });
  },
});

/**
 * Owner deletes their own listing, or an admin removes any listing. Soft delete keeps
 * history. Open requests are declined (and their borrowers notified). An owner cannot
 * delete a tool that is currently lent out; an admin can, for moderation.
 */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const me = await requireUser(ctx);
    const tool = await loadLiveTool(ctx, toolId);
    const isOwner = tool.ownerId === me._id;
    const isAdmin = me.role === "admin";
    if (!isOwner && !isAdmin) {
      fail("FORBIDDEN", "You can only delete your own listings.");
    }

    const approved = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", toolId).eq("status", "approved"),
      )
      .collect();
    const today = todayUtc();
    if (!isAdmin && approved.some((l) => l.startDate <= today)) {
      fail(
        "CONFLICT",
        "This tool is lent out right now. Mark it returned first.",
      );
    }

    const now = Date.now();
    await ctx.db.patch("tools", toolId, { removedAt: now, removedBy: me._id });

    // Upcoming approved bookings and pending requests can no longer happen.
    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", toolId).eq("status", "pending"),
      )
      .collect();
    for (const loan of [
      ...pending,
      ...approved.filter((l) => l.startDate > today),
    ]) {
      await ctx.db.patch("loans", loan._id, {
        status: "declined",
        decidedAt: now,
      });
      await enqueueLoanEvent(ctx, loan._id, "request_declined");
    }
  },
});

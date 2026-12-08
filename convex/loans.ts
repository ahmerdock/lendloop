import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  fail,
  getCurrentUser,
  requireAdminQuery,
  requireUser,
} from "./lib/auth";
import { LIMITS } from "./lib/constants";
import {
  addDays,
  daysBetween,
  isIsoDate,
  rangesOverlap,
  todayUtc,
} from "./lib/dates";
import { enqueueLoanEvent } from "./notifications";

// ---------------------------------------------------------------------------
// Mutations. Each one checks *who* may act before changing anything:
//   request      any signed-in user, not on their own tool
//   approve      the tool owner only
//   decline      the tool owner only
//   cancel       the borrower only, while pending
//   markReturned the tool owner (who confirms they got it back), or an admin
// ---------------------------------------------------------------------------

export const request = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { toolId, startDate, endDate, note }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get("tools", toolId);
    if (!tool || tool.removedAt !== undefined)
      fail("NOT_FOUND", "Tool not found.");
    if (tool.ownerId === me._id)
      fail("INVALID", "You cannot borrow your own tool.");

    validateRange(startDate, endDate);
    const cleanNote = note?.trim() || undefined;
    if (cleanNote && cleanNote.length > LIMITS.note) {
      fail("INVALID", `Note must be at most ${LIMITS.note} characters.`);
    }

    await assertNoApprovedOverlap(ctx, toolId, { startDate, endDate });

    // One open request per borrower per tool keeps the owner's inbox clean.
    const myPending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", toolId).eq("status", "pending"),
      )
      .collect();
    if (myPending.some((l) => l.borrowerId === me._id)) {
      fail("CONFLICT", "You already have a pending request for this tool.");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      borrowerId: me._id,
      ownerId: tool.ownerId,
      startDate,
      endDate,
      note: cleanNote,
      status: "pending",
    });
    await enqueueLoanEvent(ctx, loanId, "request_created");
    return loanId;
  },
});

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.ownerId !== me._id)
      fail("FORBIDDEN", "Only the owner can approve this request.");
    if (loan.status !== "pending")
      fail("CONFLICT", `This request is already ${loan.status}.`);
    if (loan.endDate < todayUtc())
      fail("CONFLICT", "These dates have already passed.");

    const tool = await ctx.db.get("tools", loan.toolId);
    if (!tool || tool.removedAt !== undefined)
      fail("NOT_FOUND", "Tool not found.");

    // Re-check at approval time: another request may have been approved meanwhile.
    // Convex mutations are serialisable transactions, so this check cannot race.
    await assertNoApprovedOverlap(ctx, loan.toolId, loan);

    const now = Date.now();
    await ctx.db.patch("loans", loanId, { status: "approved", decidedAt: now });
    await enqueueLoanEvent(ctx, loanId, "request_approved");

    // Other pending requests for overlapping dates can no longer be granted.
    const others = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", loan.toolId).eq("status", "pending"),
      )
      .collect();
    for (const other of others) {
      if (other._id !== loanId && rangesOverlap(other, loan)) {
        await ctx.db.patch("loans", other._id, {
          status: "declined",
          decidedAt: now,
        });
        await enqueueLoanEvent(ctx, other._id, "request_declined");
      }
    }
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.ownerId !== me._id)
      fail("FORBIDDEN", "Only the owner can decline this request.");
    if (loan.status !== "pending")
      fail("CONFLICT", `This request is already ${loan.status}.`);
    await ctx.db.patch("loans", loanId, {
      status: "declined",
      decidedAt: Date.now(),
    });
    await enqueueLoanEvent(ctx, loanId, "request_declined");
  },
});

export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.borrowerId !== me._id)
      fail("FORBIDDEN", "Only the borrower can cancel this request.");
    if (loan.status !== "pending")
      fail("CONFLICT", `This request is already ${loan.status}.`);
    await ctx.db.patch("loans", loanId, {
      status: "cancelled",
      decidedAt: Date.now(),
    });
    await enqueueLoanEvent(ctx, loanId, "request_cancelled");
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.ownerId !== me._id && me.role !== "admin") {
      fail("FORBIDDEN", "Only the owner can mark this loan returned.");
    }
    if (loan.status !== "approved")
      fail("CONFLICT", "Only active loans can be marked returned.");
    if (loan.startDate > todayUtc()) {
      fail("CONFLICT", "This loan has not started yet.");
    }
    await ctx.db.patch("loans", loanId, {
      status: "returned",
      returnedAt: Date.now(),
    });
    await enqueueLoanEvent(ctx, loanId, "loan_returned");
  },
});

// ---------------------------------------------------------------------------
// Queries. Each returns only loans the viewer is a party to (or all, for admins),
// and only the other party's first name, never their email.
// ---------------------------------------------------------------------------

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .order("desc")
      .take(200);
    return await Promise.all(loans.map((l) => toView(ctx, l)));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .take(200);
    return await Promise.all(loans.map((l) => toView(ctx, l)));
  },
});

export const allForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminQuery(ctx);
    const loans = await ctx.db.query("loans").order("desc").take(500);
    return await Promise.all(loans.map((l) => toView(ctx, l)));
  },
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function loadLoan(
  ctx: QueryCtx,
  loanId: Id<"loans">,
): Promise<Doc<"loans">> {
  const loan = await ctx.db.get("loans", loanId);
  if (!loan) fail("NOT_FOUND", "Request not found.");
  return loan;
}

function validateRange(startDate: string, endDate: string) {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    fail("INVALID", "Dates must be in YYYY-MM-DD format.");
  }
  const today = todayUtc();
  if (startDate < today) fail("INVALID", "Start date cannot be in the past.");
  if (endDate < startDate)
    fail("INVALID", "End date must be on or after the start date.");
  if (daysBetween(startDate, endDate) + 1 > LIMITS.maxLoanDays) {
    fail("INVALID", `Loans can be at most ${LIMITS.maxLoanDays} days.`);
  }
  if (startDate > addDays(today, LIMITS.maxDaysAhead)) {
    fail("INVALID", `You can book at most ${LIMITS.maxDaysAhead} days ahead.`);
  }
}

async function assertNoApprovedOverlap(
  ctx: QueryCtx | MutationCtx,
  toolId: Id<"tools">,
  range: { startDate: string; endDate: string },
) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
  const clash = approved.find((l) => rangesOverlap(l, range));
  if (clash) {
    fail(
      "CONFLICT",
      `Already booked ${clash.startDate} to ${clash.endDate}. Please pick other dates.`,
    );
  }
}

export type ActivityItem = {
  at: number;
  kind: "notification" | "reminder";
  label: string;
  ok: boolean;
};

const EVENT_LABELS: Record<Doc<"webhookDeliveries">["eventType"], string> = {
  request_created: "Owner notified of request",
  request_approved: "Borrower notified: approved",
  request_declined: "Borrower notified: declined",
  request_cancelled: "Owner notified: cancelled",
  loan_returned: "Borrower notified: returned",
};

/** Recent automation activity for a loan (the "Reminder sent 2 days ago" feed). */
async function activityFor(
  ctx: QueryCtx,
  loanId: Id<"loans">,
): Promise<ActivityItem[]> {
  const deliveries = await ctx.db
    .query("webhookDeliveries")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .collect();
  const reminders = await ctx.db
    .query("reminders")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .collect();

  const items: ActivityItem[] = [
    ...deliveries.map((d) => ({
      at: d.deliveredAt ?? d._creationTime,
      kind: "notification" as const,
      label:
        d.status === "delivered"
          ? EVENT_LABELS[d.eventType]
          : d.status === "pending"
            ? `${EVENT_LABELS[d.eventType]} (sending${d.attempts > 0 ? `, retry ${d.attempts}` : ""})`
            : `${EVENT_LABELS[d.eventType]} (failed)`,
      ok: d.status !== "failed",
    })),
    ...reminders.map((r) => ({
      at: r.updatedAt,
      kind: "reminder" as const,
      label:
        r.status === "sent"
          ? "Overdue reminder sent"
          : "Overdue reminder failed",
      ok: r.status === "sent",
    })),
  ];
  return items.sort((a, b) => b.at - a.at).slice(0, 5);
}

async function toView(ctx: QueryCtx, loan: Doc<"loans">) {
  const [tool, borrower, owner] = await Promise.all([
    ctx.db.get("tools", loan.toolId),
    ctx.db.get("users", loan.borrowerId),
    ctx.db.get("users", loan.ownerId),
  ]);
  const today = todayUtc();
  return {
    _id: loan._id,
    _creationTime: loan._creationTime,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Removed tool",
    toolRemoved: !tool || tool.removedAt !== undefined,
    borrowerName: borrower?.name ?? "Unknown",
    ownerName: owner?.name ?? "Unknown",
    ownerTrusted: owner?.trustedLender ?? false,
    startDate: loan.startDate,
    endDate: loan.endDate,
    note: loan.note ?? null,
    status: loan.status,
    isActive: loan.status === "approved" && loan.startDate <= today,
    isOverdue: loan.status === "approved" && loan.endDate < today,
    activity: await activityFor(ctx, loan._id),
  };
}

export type LoanView = Awaited<ReturnType<typeof toView>>;

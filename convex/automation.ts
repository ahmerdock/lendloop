import { v } from "convex/values";
import { internalMutation, internalQuery, query } from "./_generated/server";
import { requireAdminQuery } from "./lib/auth";
import { daysBetween, isIsoDate } from "./lib/dates";

// Functions behind the HTTP endpoints that n8n calls (see http.ts). They are all
// internal: the only way to reach them from outside is through a signed HTTP request.

export function reminderKeyFor(loanId: string, date: string): string {
  return `${loanId}:${date}`;
}

/**
 * Overdue loans that still need today's reminder. Loans that already have a "sent"
 * reminder for `today` are skipped, so if the n8n workflow runs twice in a day (manual
 * re-run, retry) nobody gets a second reminder.
 */
export const overdueLoans = internalQuery({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) =>
        q.eq("status", "approved").lt("endDate", today),
      )
      .take(200);

    const result = [];
    for (const loan of overdue) {
      const reminderKey = reminderKeyFor(loan._id, today);
      const existing = await ctx.db
        .query("reminders")
        .withIndex("by_key", (q) => q.eq("reminderKey", reminderKey))
        .unique();
      if (existing?.status === "sent") continue;

      const [borrower, tool] = await Promise.all([
        ctx.db.get("users", loan.borrowerId),
        ctx.db.get("tools", loan.toolId),
      ]);
      // Minimal fields: enough to write "Hi Sam, please return the drill (due 3 Dec)".
      result.push({
        loanId: loan._id,
        reminderKey,
        borrowerFirstName: borrower?.name ?? "there",
        borrowerEmail: borrower?.email ?? null,
        toolName: tool?.name ?? "the tool",
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
      });
    }
    return result;
  },
});

/**
 * Idempotent write-back from n8n. Keyed on reminderKey:
 *   no row          -> insert                      ("created")
 *   failed -> sent  -> upgrade the existing row    ("updated")
 *   anything else   -> leave it alone              ("unchanged")
 * A retried or duplicated request can therefore never create a second reminder record.
 */
export const recordReminder = internalMutation({
  args: {
    reminderKey: v.string(),
    loanId: v.id("loans"),
    status: v.union(v.literal("sent"), v.literal("failed")),
    detail: v.optional(v.string()),
    n8nExecutionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const [keyLoanId, date] = args.reminderKey.split(":");
    if (keyLoanId !== args.loanId || !date || !isIsoDate(date)) {
      throw new Error("reminderKey does not match loanId:YYYY-MM-DD");
    }
    const loan = await ctx.db.get("loans", args.loanId);
    if (!loan) throw new Error("unknown loan");

    const existing = await ctx.db
      .query("reminders")
      .withIndex("by_key", (q) => q.eq("reminderKey", args.reminderKey))
      .unique();
    const detail = args.detail?.slice(0, 300);

    if (!existing) {
      await ctx.db.insert("reminders", {
        reminderKey: args.reminderKey,
        loanId: args.loanId,
        date,
        status: args.status,
        detail,
        n8nExecutionId: args.n8nExecutionId,
        updatedAt: Date.now(),
      });
      return "created" as const;
    }
    if (existing.status === "failed" && args.status === "sent") {
      await ctx.db.patch("reminders", existing._id, {
        status: "sent",
        detail,
        n8nExecutionId: args.n8nExecutionId,
        updatedAt: Date.now(),
      });
      return "updated" as const;
    }
    return "unchanged" as const;
  },
});

/** Called by the n8n error workflow. Idempotent per n8n execution id. */
export const recordAutomationError = internalMutation({
  args: {
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationErrors")
      .withIndex("by_execution", (q) => q.eq("executionId", args.executionId))
      .unique();
    if (existing) return "unchanged" as const;
    await ctx.db.insert("automationErrors", {
      executionId: args.executionId.slice(0, 100),
      workflowName: args.workflowName.slice(0, 200),
      nodeName: args.nodeName?.slice(0, 200),
      message: args.message.slice(0, 500),
      occurredAt: Date.now(),
    });
    return "created" as const;
  },
});

/** Admin: recent n8n workflow failures and reminder results. */
export const recentForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminQuery(ctx);
    const errors = await ctx.db
      .query("automationErrors")
      .order("desc")
      .take(20);
    const reminders = await ctx.db.query("reminders").order("desc").take(20);
    return {
      errors: errors.map((e) => ({
        _id: e._id,
        workflowName: e.workflowName,
        nodeName: e.nodeName ?? null,
        message: e.message,
        occurredAt: e.occurredAt,
      })),
      reminders: reminders.map((r) => ({
        _id: r._id,
        loanId: r.loanId,
        date: r.date,
        status: r.status,
        detail: r.detail ?? null,
        updatedAt: r.updatedAt,
      })),
    };
  },
});

import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { addDays, todayUtc } from "./lib/dates";

// Demo helpers. Internal only: callable from the Convex dashboard or CLI by someone
// with deploy access, never from the browser.

/**
 * Make an approved loan overdue so the reminder workflow has something to do:
 *   npx convex run devtools:makeOverdue '{"loanId":"<id>","daysOverdue":2}'
 */
export const makeOverdue = internalMutation({
  args: { loanId: v.id("loans"), daysOverdue: v.optional(v.number()) },
  handler: async (ctx, { loanId, daysOverdue = 2 }) => {
    const loan = await ctx.db.get("loans", loanId);
    if (!loan) throw new Error("Loan not found");
    if (loan.status !== "approved")
      throw new Error("Only approved loans can be made overdue");
    const endDate = addDays(todayUtc(), -Math.max(1, daysOverdue));
    await ctx.db.patch("loans", loanId, {
      startDate: addDays(endDate, -3),
      endDate,
    });
    return `Loan now ended on ${endDate}`;
  },
});

/**
 * Seed a few listings owned by an existing user, so the public page is not empty:
 *   npx convex run devtools:seedTools '{"email":"you@example.com"}'
 */
export const seedTools = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const owner = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!owner) throw new Error("Sign in to the app with this email first");
    const samples = [
      {
        name: "Cordless drill (18V)",
        category: "power_tools",
        condition: "good",
        description: "Two batteries and a basic bit set.",
      },
      {
        name: "Hedge trimmer",
        category: "garden",
        condition: "fair",
        description: "Electric, 10 m cable.",
      },
      {
        name: "Stand mixer",
        category: "kitchen",
        condition: "like_new",
        description: "With dough hook and whisk.",
      },
      {
        name: "4-person tent",
        category: "camping",
        condition: "good",
        description: "Pitches in about 10 minutes.",
      },
    ] as const;
    for (const s of samples)
      await ctx.db.insert("tools", { ownerId: owner._id, ...s });
    return `Added ${samples.length} tools for ${owner.name}`;
  },
});

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  CATEGORIES,
  CONDITIONS,
  LOAN_EVENT_TYPES,
  LOAN_STATUSES,
} from "./lib/constants";

// Validators derived from the shared constants, reused in function args.
export const categoryValidator = v.union(
  ...CATEGORIES.map((c) => v.literal(c.value)),
);
export const conditionValidator = v.union(
  ...CONDITIONS.map((c) => v.literal(c.value)),
);
export const loanStatusValidator = v.union(
  ...LOAN_STATUSES.map((s) => v.literal(s)),
);
export const loanEventTypeValidator = v.union(
  ...LOAN_EVENT_TYPES.map((e) => v.literal(e)),
);

export default defineSchema({
  // One row per Clerk user. The role lives here (not in Clerk metadata) so every
  // permission check happens inside Convex against data the client cannot edit.
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.string(),
    // Only used as the recipient address for (mock) notifications. Never returned
    // to other users.
    email: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("user")),
    trustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    // Soft delete keeps loan history intact after a listing is removed.
    removedAt: v.optional(v.number()),
    removedBy: v.optional(v.id("users")),
  })
    .index("by_owner", ["ownerId"])
    .index("by_removed", ["removedAt"]),

  // A borrow request and, once approved, the loan itself.
  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    // Denormalised from the tool so "incoming requests" is a single index lookup.
    ownerId: v.id("users"),
    // Calendar dates as YYYY-MM-DD (inclusive). Dates, not instants, so there is no
    // timezone ambiguity about which day a loan ends.
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
    status: loanStatusValidator,
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_owner", ["ownerId"])
    .index("by_status_end", ["status", "endDate"]),

  // Outbox for Convex -> n8n notifications. One row per (loan, event). The row is
  // written in the same transaction as the status change, so an event is never lost
  // and never queued twice for the same transition.
  webhookDeliveries: defineTable({
    eventId: v.string(),
    loanId: v.id("loans"),
    eventType: loanEventTypeValidator,
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("failed"),
    ),
    attempts: v.number(),
    lastError: v.optional(v.string()),
    deliveredAt: v.optional(v.number()),
    nextAttemptAt: v.optional(v.number()),
  })
    .index("by_event", ["eventId"])
    .index("by_loan", ["loanId"])
    .index("by_status", ["status"]),

  // Overdue reminders written back by n8n. reminderKey = `${loanId}:${date}` gives
  // at most one reminder per loan per day no matter how often n8n retries.
  reminders: defineTable({
    reminderKey: v.string(),
    loanId: v.id("loans"),
    date: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    detail: v.optional(v.string()),
    n8nExecutionId: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_key", ["reminderKey"])
    .index("by_loan", ["loanId"]),

  // Failures reported by the n8n error workflow, shown to admins.
  automationErrors: defineTable({
    executionId: v.string(),
    workflowName: v.string(),
    nodeName: v.optional(v.string()),
    message: v.string(),
    occurredAt: v.number(),
  }).index("by_execution", ["executionId"]),
});

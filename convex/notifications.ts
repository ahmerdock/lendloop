import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { fail, requireAdmin, requireAdminQuery } from "./lib/auth";
import type { LoanEventType } from "./lib/constants";
import { signPayload } from "./lib/hmac";

// Convex -> n8n "request notification" pipeline (transactional outbox):
//
//   1. A loan mutation calls enqueueLoanEvent(). In the SAME transaction it inserts a
//      webhookDeliveries row and schedules `deliver`. If the mutation fails, neither
//      happens; if it commits, delivery is guaranteed to be attempted.
//   2. `deliver` (an action, because it does network I/O) builds a minimal payload,
//      signs it with HMAC and POSTs it to the n8n webhook.
//   3. On failure it backs off and retries (MAX_ATTEMPTS). After the last attempt the
//      row is marked "failed" and shows up on the admin Automation panel, where it can
//      be retried by hand.
//
// The eventId (`${loanId}:${eventType}`) travels as the Idempotency-Key header, and the
// n8n workflow drops any eventId it has already processed, so a retry after a timeout
// (where n8n did receive the first attempt) does not notify the user twice.

const AUDIENCE = "n8n.loan-events";
const MAX_ATTEMPTS = 5;
const BACKOFF_MS = [0, 30_000, 2 * 60_000, 10 * 60_000, 30 * 60_000];
const REQUEST_TIMEOUT_MS = 10_000;

export async function enqueueLoanEvent(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  eventType: LoanEventType,
) {
  const eventId = `${loanId}:${eventType}`;
  const existing = await ctx.db
    .query("webhookDeliveries")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .unique();
  if (existing) return; // Same transition already queued: nothing to do.

  const deliveryId = await ctx.db.insert("webhookDeliveries", {
    eventId,
    loanId,
    eventType,
    status: "pending",
    attempts: 0,
  });
  await ctx.scheduler.runAfter(0, internal.notifications.deliver, {
    deliveryId,
  });
}

/**
 * Builds the outgoing payload. Data minimisation: only what a notification needs:
 * the recipient's first name and address, the tool name and dates. No phone numbers,
 * no notes, no details about the other party beyond their first name.
 */
export const buildPayload = internalQuery({
  args: { deliveryId: v.id("webhookDeliveries") },
  handler: async (ctx, { deliveryId }) => {
    const delivery = await ctx.db.get("webhookDeliveries", deliveryId);
    if (!delivery) return null;
    const loan = await ctx.db.get("loans", delivery.loanId);
    if (!loan) return null;
    const tool = await ctx.db.get("tools", loan.toolId);

    // Requests and cancellations go to the owner; decisions and returns to the borrower.
    const toOwner =
      delivery.eventType === "request_created" ||
      delivery.eventType === "request_cancelled";
    const recipient = await ctx.db.get(
      "users",
      toOwner ? loan.ownerId : loan.borrowerId,
    );
    const counterpart = await ctx.db.get(
      "users",
      toOwner ? loan.borrowerId : loan.ownerId,
    );

    return {
      status: delivery.status,
      eventId: delivery.eventId,
      payload: {
        eventId: delivery.eventId,
        eventType: delivery.eventType,
        occurredAt: new Date(delivery._creationTime).toISOString(),
        recipient: {
          role: toOwner ? "owner" : "borrower",
          firstName: recipient?.name ?? "there",
          email: recipient?.email ?? null,
        },
        counterpartFirstName: counterpart?.name ?? "a neighbour",
        toolName: tool?.name ?? "a tool",
        startDate: loan.startDate,
        endDate: loan.endDate,
      },
    };
  },
});

export const deliver = internalAction({
  args: { deliveryId: v.id("webhookDeliveries") },
  handler: async (ctx, { deliveryId }) => {
    const job = await ctx.runQuery(internal.notifications.buildPayload, {
      deliveryId,
    });
    if (!job || job.status !== "pending") return;

    const url = process.env.N8N_LOAN_EVENTS_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_HMAC_SECRET;
    if (!url || !secret) {
      await ctx.runMutation(internal.notifications.recordFailure, {
        deliveryId,
        error: "N8N_LOAN_EVENTS_WEBHOOK_URL or LENDLOOP_HMAC_SECRET is not set",
      });
      return;
    }

    const body = JSON.stringify(job.payload);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": job.eventId,
          ...(await signPayload(secret, AUDIENCE, body)),
        },
        body,
        signal: controller.signal,
      });
      if (!res.ok) {
        // Body may echo our payload; keep only the status in our logs.
        throw new Error(`n8n responded ${res.status}`);
      }
      await ctx.runMutation(internal.notifications.recordSuccess, {
        deliveryId,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === "AbortError"
            ? `timed out after ${REQUEST_TIMEOUT_MS / 1000}s`
            : err.message
          : "unknown error";
      await ctx.runMutation(internal.notifications.recordFailure, {
        deliveryId,
        error: message.slice(0, 300),
      });
    } finally {
      clearTimeout(timer);
    }
  },
});

export const recordSuccess = internalMutation({
  args: { deliveryId: v.id("webhookDeliveries") },
  handler: async (ctx, { deliveryId }) => {
    const d = await ctx.db.get("webhookDeliveries", deliveryId);
    if (!d || d.status === "delivered") return;
    await ctx.db.patch("webhookDeliveries", deliveryId, {
      status: "delivered",
      attempts: d.attempts + 1,
      deliveredAt: Date.now(),
      lastError: undefined,
      nextAttemptAt: undefined,
    });
  },
});

/** Counts the attempt and either schedules a retry with backoff or gives up visibly. */
export const recordFailure = internalMutation({
  args: { deliveryId: v.id("webhookDeliveries"), error: v.string() },
  handler: async (ctx, { deliveryId, error }) => {
    const d = await ctx.db.get("webhookDeliveries", deliveryId);
    if (!d || d.status !== "pending") return;
    const attempts = d.attempts + 1;
    console.warn(`Delivery ${d.eventId} attempt ${attempts} failed: ${error}`);

    if (attempts >= MAX_ATTEMPTS) {
      await ctx.db.patch("webhookDeliveries", deliveryId, {
        status: "failed",
        attempts,
        lastError: error,
        nextAttemptAt: undefined,
      });
      return;
    }
    const delay = BACKOFF_MS[attempts] ?? BACKOFF_MS[BACKOFF_MS.length - 1];
    await ctx.db.patch("webhookDeliveries", deliveryId, {
      attempts,
      lastError: error,
      nextAttemptAt: Date.now() + delay,
    });
    await ctx.scheduler.runAfter(delay, internal.notifications.deliver, {
      deliveryId,
    });
  },
});

/** Admin: deliveries that exhausted their retries. */
export const failedDeliveries = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminQuery(ctx);
    const failed = await ctx.db
      .query("webhookDeliveries")
      .withIndex("by_status", (q) => q.eq("status", "failed"))
      .order("desc")
      .take(50);
    const pending = await ctx.db
      .query("webhookDeliveries")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(100);
    return {
      pendingCount: pending.length,
      failed: failed.map((d) => ({
        _id: d._id,
        eventId: d.eventId,
        eventType: d.eventType,
        attempts: d.attempts,
        lastError: d.lastError ?? null,
        createdAt: d._creationTime,
      })),
    };
  },
});

/** Admin: put a failed delivery back in the queue. Same eventId, so still idempotent. */
export const retryDelivery = mutation({
  args: { deliveryId: v.id("webhookDeliveries") },
  handler: async (ctx, { deliveryId }) => {
    await requireAdmin(ctx);
    const d = await ctx.db.get("webhookDeliveries", deliveryId);
    if (!d) fail("NOT_FOUND", "Delivery not found.");
    if (d.status !== "failed")
      fail("CONFLICT", "Only failed deliveries can be retried.");
    await ctx.db.patch("webhookDeliveries", deliveryId, {
      status: "pending",
      attempts: 0,
      lastError: undefined,
    });
    await ctx.scheduler.runAfter(0, internal.notifications.deliver, {
      deliveryId,
    });
  },
});

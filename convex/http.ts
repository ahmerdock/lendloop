import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import { todayUtc } from "./lib/dates";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verifySignature,
} from "./lib/hmac";

// HTTP endpoints for n8n, served at https://<deployment>.convex.site/automation/...
// Every request must carry a valid HMAC signature (see lib/hmac.ts). Anything else gets
// a 401 with no detail, so the endpoints reveal nothing to a caller without the secret.

const http = httpRouter();

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Wraps a handler with signature verification. The raw body is read once, verified,
 * and only then parsed, so we never act on bytes that were not signed.
 */
function signedEndpoint(
  audience: string,
  handler: (ctx: ActionCtx, rawBody: string) => Promise<Response>,
) {
  return httpAction(async (ctx, request) => {
    const secret = process.env.LENDLOOP_HMAC_SECRET;
    if (!secret) {
      console.error("LENDLOOP_HMAC_SECRET is not set on this deployment");
      return json(503, { error: "not configured" });
    }
    const rawBody = await request.text();
    if (rawBody.length > 64 * 1024)
      return json(413, { error: "payload too large" });

    const check = await verifySignature({
      secret,
      audience,
      rawBody,
      timestampHeader: request.headers.get(TIMESTAMP_HEADER),
      signatureHeader: request.headers.get(SIGNATURE_HEADER),
    });
    if (!check.ok) {
      // Log the reason server-side only.
      console.warn(`Rejected ${audience}: ${check.reason}`);
      return json(401, { error: "unauthorized" });
    }
    try {
      return await handler(ctx, rawBody);
    } catch (err) {
      // Validation errors from internal mutations land here (bad ids, wrong shapes).
      console.warn(`Bad request to ${audience}:`, err);
      return json(400, { error: "bad request" });
    }
  });
}

http.route({
  path: "/automation/overdue-loans",
  method: "GET",
  handler: signedEndpoint("convex.overdue-loans", async (ctx) => {
    const today = todayUtc();
    const loans = await ctx.runQuery(internal.automation.overdueLoans, {
      today,
    });
    return json(200, { date: today, count: loans.length, loans });
  }),
});

http.route({
  path: "/automation/reminder-status",
  method: "POST",
  handler: signedEndpoint("convex.reminder-status", async (ctx, rawBody) => {
    const body = JSON.parse(rawBody);
    // The internal mutation's validators reject unexpected types and fields.
    const result = await ctx.runMutation(internal.automation.recordReminder, {
      reminderKey: body.reminderKey,
      loanId: body.loanId,
      status: body.status,
      detail: body.detail ?? undefined,
      n8nExecutionId: body.n8nExecutionId ?? undefined,
    });
    return json(200, { result });
  }),
});

http.route({
  path: "/automation/errors",
  method: "POST",
  handler: signedEndpoint("convex.automation-errors", async (ctx, rawBody) => {
    const body = JSON.parse(rawBody);
    const result = await ctx.runMutation(
      internal.automation.recordAutomationError,
      {
        executionId: String(body.executionId),
        workflowName: String(body.workflowName),
        nodeName: body.nodeName ? String(body.nodeName) : undefined,
        message: String(body.message),
      },
    );
    return json(200, { result });
  }),
});

export default http;

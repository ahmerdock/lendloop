"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import Badge from "@/components/badge";
import Card from "@/components/card";
import CustomButton from "@/components/custom-button";
import ErrorText from "@/components/error-text";
import Loading from "@/components/loading";
import useAsyncAction from "@/hooks/use-async-action";
import { timeAgo } from "@/lib/format";

/** Failures from both directions of the n8n integration, in one place. */
const AutomationHealth = () => {
  const deliveries = useQuery(api.notifications.failedDeliveries);
  const recent = useQuery(api.automation.recentForAdmin);
  const retry = useMutation(api.notifications.retryDelivery);
  const { error, run } = useAsyncAction();

  if (deliveries === undefined || recent === undefined) return <Loading />;
  const healthy = deliveries.failed.length === 0 && recent.errors.length === 0;

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
        Automation health
        {healthy ? (
          <Badge tone="green">All good</Badge>
        ) : (
          <Badge tone="clay">Needs attention</Badge>
        )}
        {deliveries.pendingCount > 0 && (
          <Badge tone="amber">{deliveries.pendingCount} sending</Badge>
        )}
      </h2>
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h3 className="mb-2 text-sm font-semibold">
            Notifications that gave up
          </h3>
          {deliveries.failed.length === 0 ? (
            <p className="text-sm text-muted">None. Every event reached n8n.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {deliveries.failed.map((d) => (
                <li key={d._id}>
                  <p className="font-mono text-xs">{d.eventType}</p>
                  <p className="text-muted">
                    {d.attempts} attempts · {d.lastError} ·{" "}
                    {timeAgo(d.createdAt)}
                  </p>
                  <CustomButton
                    variant="secondary"
                    className="mt-1"
                    onClick={() => run(() => retry({ deliveryId: d._id }))}
                  >
                    Retry
                  </CustomButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h3 className="mb-2 text-sm font-semibold">n8n workflow errors</h3>
          {recent.errors.length === 0 ? (
            <p className="text-sm text-muted">
              No failures reported by the n8n error workflow.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {recent.errors.map((e) => (
                <li key={e._id}>
                  <p className="font-medium">{e.workflowName}</p>
                  <p className="text-muted">
                    {e.nodeName ? `${e.nodeName}: ` : ""}
                    {e.message} · {timeAgo(e.occurredAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h3 className="mb-2 text-sm font-semibold">
            Recent overdue reminders
          </h3>
          {recent.reminders.length === 0 ? (
            <p className="text-sm text-muted">No reminders sent yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {recent.reminders.map((r) => (
                <li
                  key={r._id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-muted">{r.date}</span>
                  <Badge tone={r.status === "sent" ? "green" : "clay"}>
                    {r.status}
                  </Badge>
                  <span className="text-xs text-muted">
                    {timeAgo(r.updatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
};

export default AutomationHealth;

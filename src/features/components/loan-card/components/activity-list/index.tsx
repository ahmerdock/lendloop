import type { LoanView } from "@/interfaces";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Recent automation activity on a loan, e.g. "Overdue reminder sent · 2 days ago". */
const ActivityList = ({ activity }: { activity: LoanView["activity"] }) => {
  if (activity.length === 0) return <span />;
  return (
    <ul
      className="space-y-0.5 text-xs text-muted"
      aria-label="Automation activity"
    >
      {activity.map((item, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              item.ok ? "bg-brand" : "bg-clay",
            )}
          />
          {item.label} · {timeAgo(item.at)}
        </li>
      ))}
    </ul>
  );
};

export default ActivityList;

import { cn } from "@/lib/utils";
import type { IBadgeProps, TBadgeTone } from "./badge.interface";

const TONES: Record<TBadgeTone, string> = {
  green: "bg-brand-soft text-brand-dark",
  clay: "bg-clay-soft text-clay",
  amber: "bg-amber-soft text-amber-ink",
  grey: "bg-grey-soft text-muted",
};

const Badge = (props: IBadgeProps) => {
  const { tone = "grey", children } = props;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
};

export default Badge;

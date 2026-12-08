import type { ReactNode } from "react";

export type TBadgeTone = "green" | "clay" | "amber" | "grey";

export interface IBadgeProps {
  tone?: TBadgeTone;
  children: ReactNode;
}

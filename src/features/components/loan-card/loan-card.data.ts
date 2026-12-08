import type { TBadgeTone } from "@/components/badge/badge.interface";
import type { LoanView } from "@/interfaces";

export const LOAN_STATUS: Record<
  LoanView["status"],
  { label: string; tone: TBadgeTone }
> = {
  pending: { label: "Pending", tone: "amber" },
  approved: { label: "Approved", tone: "green" },
  declined: { label: "Declined", tone: "grey" },
  cancelled: { label: "Cancelled", tone: "grey" },
  returned: { label: "Returned", tone: "grey" },
};

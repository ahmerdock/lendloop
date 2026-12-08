// Shared constants used by both Convex functions and the Next.js UI.
// Keeping them in one place means the validators and the dropdowns can never drift apart.

export const CATEGORIES = [
  { value: "power_tools", label: "Power tools" },
  { value: "hand_tools", label: "Hand tools" },
  { value: "garden", label: "Garden" },
  { value: "kitchen", label: "Kitchen" },
  { value: "camping", label: "Camping" },
  { value: "cleaning", label: "Cleaning" },
  { value: "other", label: "Other" },
] as const;

export const CONDITIONS = [
  { value: "like_new", label: "Like new" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
  { value: "worn", label: "Well used" },
] as const;

export type Category = (typeof CATEGORIES)[number]["value"];
export type Condition = (typeof CONDITIONS)[number]["value"];

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "cancelled",
  "returned",
] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

// The notification events Convex sends to n8n. Each one can happen at most once per loan,
// so `${loanId}:${eventType}` is a natural idempotency key.
export const LOAN_EVENT_TYPES = [
  "request_created",
  "request_approved",
  "request_declined",
  "request_cancelled",
  "loan_returned",
] as const;
export type LoanEventType = (typeof LOAN_EVENT_TYPES)[number];

export const LIMITS = {
  toolName: 80,
  description: 500,
  note: 300,
  maxLoanDays: 30,
  // How far ahead a borrower can book.
  maxDaysAhead: 180,
} as const;

export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function conditionLabel(value: string): string {
  return CONDITIONS.find((c) => c.value === value)?.label ?? value;
}

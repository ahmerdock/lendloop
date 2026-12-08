import { ConvexError } from "convex/values";

/** "2026-12-08" -> "8 Dec 2026". Parsed as UTC so the day never shifts by timezone. */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatRange(start: string, end: string): string {
  return start === end
    ? formatDate(start)
    : `${formatDate(start)} to ${formatDate(end)}`;
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** 1733650000000 -> "2 days ago" */
export function timeAgo(ms: number, now: number = Date.now()): string {
  const seconds = Math.round((ms - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return rtf.format(seconds, "second");
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), "hour");
  return rtf.format(Math.round(seconds / 86400), "day");
}

/** Today's date in UTC, matching the server's notion of "today". */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Pulls the user-safe message out of a ConvexError thrown by our functions. */
export function errorMessage(err: unknown): string {
  if (err instanceof ConvexError) {
    const data = err.data as { message?: string } | string;
    return typeof data === "string"
      ? data
      : (data.message ?? "Something went wrong.");
  }
  return "Something went wrong. Please try again.";
}

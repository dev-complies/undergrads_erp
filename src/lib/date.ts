/**
 * Timezone-aware date formatting utilities.
 * All timestamps are stored in UTC ISO-8601 format and formatted
 * according to the organization's configured timezone (default: Asia/Kolkata).
 */

export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_DATE_FORMAT = "dd MMM yyyy";
export const DEFAULT_TIME_FORMAT = "12h";

export function formatInCompanyTimezone(
  isoString: string | Date | null | undefined,
  options?: {
    timezone?: string;
    includeTime?: boolean;
    timeFormat?: "12h" | "24h";
  }
): string {
  if (!isoString) return "—";
  const date = typeof isoString === "string" ? new Date(isoString) : isoString;
  if (Number.isNaN(date.getTime())) return "—";

  const timeZone = options?.timezone || DEFAULT_TIMEZONE;
  const includeTime = options?.includeTime ?? false;
  const hour12 = (options?.timeFormat || DEFAULT_TIME_FORMAT) === "12h";

  const datePart = new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);

  if (!includeTime) return datePart;

  const timePart = new Intl.DateTimeFormat("en-IN", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12,
  }).format(date);

  return `${datePart}, ${timePart}`;
}

export function formatRelativeTime(isoString: string | Date): string {
  const date = typeof isoString === "string" ? new Date(isoString) : isoString;
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatInCompanyTimezone(date);
}

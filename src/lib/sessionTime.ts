/**
 * Session dates and times, always in Indian Standard Time.
 *
 * Every session is run from India, so a visitor in another time zone must still see the IST time the session is
 * held at. Formatting goes through Intl with an explicit Asia/Kolkata zone instead of the browser's own zone.
 */

export const IST_ZONE = "Asia/Kolkata";

const valid = (iso?: string | null): Date | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const parts = (d: Date, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-IN", { timeZone: IST_ZONE, ...options })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;

/** "Thu, 03 Dec 2026" in IST, or null for a missing date. */
export const istDate = (iso?: string | null): string | null => {
  const d = valid(iso);
  if (!d) return null;
  const p = parts(d, { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
};

/** "10:30 AM" in IST, or null for a missing date. */
export const istTime = (iso?: string | null): string | null => {
  const d = valid(iso);
  if (!d) return null;
  const p = parts(d, { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${p.hour}:${p.minute} ${(p.dayPeriod ?? "").toUpperCase()}`.trim();
};

/** Month and day for a date badge ("Dec", "3"), in IST. */
export const istBadge = (iso?: string | null): { month: string; day: string } | null => {
  const d = valid(iso);
  if (!d) return null;
  const p = parts(d, { month: "short", day: "numeric" });
  return { month: p.month, day: p.day };
};

/** True when the date falls exactly on midnight IST, i.e. it was saved as a date only, with no time of day. */
const isDateOnly = (d: Date) => {
  const p = parts(d, { hour: "2-digit", minute: "2-digit", hour12: false });
  return (p.hour === "00" || p.hour === "24") && p.minute === "00";
};

/** "03:00 PM to 04:00 PM IST" from an ISO start and end, or null when the start carries no time of day. */
export const timeRange = (startIso?: string | null, endIso?: string | null): string | null => {
  const start = valid(startIso);
  if (!start || isDateOnly(start)) return null;
  const end = valid(endIso);
  return end ? `${istTime(startIso)} to ${istTime(endIso)} IST` : `${istTime(startIso)} IST`;
};

export type SessionStatus = "upcoming" | "ongoing" | "ended" | "unscheduled";

/**
 * Where a session stands at `now`. Ongoing means it has started and not yet ended. A session with no end date is
 * treated as running until the end of its start day (IST).
 */
export const sessionStatus = (startIso?: string | null, endIso?: string | null, now: Date = new Date()): SessionStatus => {
  const start = valid(startIso);
  if (!start) return "unscheduled";
  if (now < start) return "upcoming";
  let end = valid(endIso);
  if (!end) {
    const day = parts(start, { year: "numeric", month: "2-digit", day: "2-digit" });
    end = new Date(`${day.year}-${day.month}-${day.day}T23:59:59.999+05:30`);
  }
  return now <= end ? "ongoing" : "ended";
};

/** "December 2026" in IST, for grouping sessions by month; null for a missing date. */
export const istMonthYear = (iso?: string | null): string | null => {
  const d = valid(iso);
  if (!d) return null;
  const p = parts(d, { month: "long", year: "numeric" });
  return `${p.month} ${p.year}`;
};

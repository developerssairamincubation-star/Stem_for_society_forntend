/**
 * Daily sign-out for the admin and partner dashboards.
 *
 * A sign-in lasts for the rest of the day in SESSION_TIME_ZONE (India by
 * default): closing the tab, refreshing or opening a new tab does not ask for
 * the password again. After midnight in that zone the session ends - but only
 * once nobody has used the dashboard for IDLE_BEFORE_DAILY_SIGN_OUT_MS and no
 * save or upload is still running, so work in progress at midnight is never
 * cut off.
 *
 * This is a convenience policy in the browser. The API token still carries its
 * own expiry (1 day), which the server enforces whatever happens here.
 */

/**
 * Lifetime of a sign-in token, matching AUTH_TOKEN_EXPIRES_IN ("1d") in the backend. A stored sign-in older
 * than this is discarded in the browser too, so nobody sees a signed-in screen whose every request fails.
 */
export const AUTH_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type DailyRole = "admin" | "partner";

const FALLBACK_TIME_ZONE = "Asia/Kolkata";

export const SESSION_TIME_ZONE: string =
  (import.meta.env.VITE_SESSION_TIME_ZONE as string | undefined)?.trim() ||
  FALLBACK_TIME_ZONE;

/** How long the dashboard must sit unused after midnight before it signs out. */
export const IDLE_BEFORE_DAILY_SIGN_OUT_MS = 30 * 60 * 1000;

export const SESSION_STORAGE_KEY: Record<DailyRole, string> = {
  admin: "adminAuth",
  partner: "partnerAuth",
};

const ACTIVITY_STORAGE_KEY: Record<DailyRole, string> = {
  admin: "adminLastActive",
  partner: "partnerLastActive",
};

/** Calendar day ("2026-12-01") of a moment, in the given time zone. */
export function dayInZone(ms: number, timeZone: string = SESSION_TIME_ZONE): string {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  };
  try {
    return new Intl.DateTimeFormat("en-CA", { ...options, timeZone }).format(ms);
  } catch {
    // A mistyped VITE_SESSION_TIME_ZONE must not lock everyone out.
    return new Intl.DateTimeFormat("en-CA", {
      ...options,
      timeZone: FALLBACK_TIME_ZONE,
    }).format(ms);
  }
}

export type SessionClock = {
  /** Day the session started on, stamped at sign-in. */
  sessionDay?: string;
  /** Sign-in time; used for sessions stored before sessionDay existed. */
  signedInAt?: number;
  /** Last time the person used the dashboard. */
  lastActiveAt?: number;
  now: number;
  /** A save or upload is still running. */
  busy?: boolean;
  timeZone?: string;
};

/** True once a session from an earlier day has been left idle long enough. */
export function sessionHasLapsed({
  sessionDay,
  signedInAt,
  lastActiveAt,
  now,
  busy = false,
  timeZone = SESSION_TIME_ZONE,
}: SessionClock): boolean {
  const startedOn =
    sessionDay ?? (signedInAt ? dayInZone(signedInAt, timeZone) : undefined);
  // Nothing to go on: leave it to the token's own expiry.
  if (!startedOn) return false;
  if (dayInZone(now, timeZone) === startedOn) return false;
  if (busy) return false;
  const lastUse = Math.max(lastActiveAt ?? 0, signedInAt ?? 0);
  return now - lastUse >= IDLE_BEFORE_DAILY_SIGN_OUT_MS;
}

/** The fields stored next to the token when someone signs in. */
export function stampSession<T extends object>(data: T, now: number = Date.now()) {
  return { ...data, timestamp: now, sessionDay: dayInZone(now) };
}

export function recordActivity(role: DailyRole, now: number = Date.now()): void {
  try {
    localStorage.setItem(ACTIVITY_STORAGE_KEY[role], String(now));
  } catch {
    /* storage unavailable: the session simply cannot be extended */
  }
}

export function readActivity(role: DailyRole): number | undefined {
  try {
    const value = Number(localStorage.getItem(ACTIVITY_STORAGE_KEY[role]));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

export function forgetActivity(role: DailyRole): void {
  try {
    localStorage.removeItem(ACTIVITY_STORAGE_KEY[role]);
  } catch {
    /* nothing else to do */
  }
}

/** Has the session saved in this browser for `role` run past its day? */
export function storedSessionHasLapsed(
  role: DailyRole,
  stored: { sessionDay?: string; timestamp?: number },
  now: number = Date.now(),
  busy = false,
): boolean {
  return sessionHasLapsed({
    sessionDay: stored.sessionDay,
    signedInAt: stored.timestamp,
    lastActiveAt: readActivity(role),
    now,
    busy,
  });
}

/**
 * The page to return to after signing in again, from a ?returnTo= value.
 * Only paths inside the same dashboard are accepted, so the link cannot be
 * used to send someone off-site or into another role's area.
 */
export function safeAreaReturnTo(
  raw: string | null | undefined,
  area: "/admin" | "/partner",
): string | undefined {
  if (!raw) return undefined;
  if (!raw.startsWith(area)) return undefined;
  const next = raw.charAt(area.length);
  if (next && next !== "/" && next !== "?" && next !== "#") return undefined;
  if (raw.includes("\\") || raw.includes("//")) return undefined;
  if ([...raw].some((c) => c.charCodeAt(0) < 32)) return undefined;
  if (/\/sign(in|up)(\/|\?|#|$)/.test(raw)) return undefined;
  return raw;
}

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "react-toastify";
import {
  DailyRole,
  recordActivity,
  SESSION_STORAGE_KEY,
  storedSessionHasLapsed,
} from "./session";

/** Write the "last used" time at most this often. */
const ACTIVITY_WRITE_INTERVAL_MS = 30 * 1000;
/** How often an open dashboard checks whether its day is over. */
const CHECK_INTERVAL_MS = 60 * 1000;

const ACTIVITY_EVENTS = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
] as const;

/**
 * Keeps an admin or partner signed in through the day and signs them out once
 * the day (India time by default) is over and the dashboard is idle. See
 * lib/session.ts for the rule.
 *
 * Mount it in the dashboard layout while someone is signed in.
 */
export function useDailySignOut(
  role: DailyRole,
  signedIn: boolean,
  signOut: () => void,
) {
  const queryClient = useQueryClient();
  // The latest signOut without restarting the timers on every render.
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  useEffect(() => {
    if (!signedIn) return;

    let ended = false;
    const check = () => {
      if (ended) return;
      let stored: { sessionDay?: string; timestamp?: number } | null = null;
      try {
        stored = JSON.parse(
          localStorage.getItem(SESSION_STORAGE_KEY[role]) ?? "null",
        );
      } catch {
        stored = null;
      }
      if (!stored) return;
      // A save or upload still running counts as work in progress.
      const busy = queryClient.isMutating() > 0;
      if (storedSessionHasLapsed(role, stored, Date.now(), busy)) {
        ended = true;
        toast.info("You were signed out for the day. Please sign in again.", {
          toastId: "daily-sign-out",
        });
        signOutRef.current();
      }
    };

    // Check before listening, so the first mouse move after opening the
    // dashboard the next morning cannot count as "still working".
    check();

    let lastWrite = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - lastWrite < ACTIVITY_WRITE_INTERVAL_MS) return;
      lastWrite = now;
      recordActivity(role, now);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, { passive: true });
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);

    return () => {
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, onActivity);
      }
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      window.clearInterval(timer);
    };
  }, [role, signedIn, queryClient]);
}

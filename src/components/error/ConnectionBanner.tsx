import { RotateCcw, WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { queryClient } from "../../lib/api";
import {
  getConnectivitySnapshot,
  subscribeConnectivity,
} from "../../lib/connectivity";

/**
 * A persistent, non-blocking notice shown when the device is offline or the API
 * has stopped answering.
 *
 * It deliberately does not cover the page: cached content stays readable and
 * navigation keeps working, the visitor just knows why things are stale.
 */
export default function ConnectionBanner() {
  const { browserOnline, apiReachable } = useSyncExternalStore(
    subscribeConnectivity,
    getConnectivitySnapshot,
    getConnectivitySnapshot,
  );

  if (browserOnline && apiReachable) return null;

  const offline = !browserOnline;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 bottom-0 z-[9999] flex items-center justify-center gap-2 bg-slate-900/95 px-3 py-2 text-xs text-white backdrop-blur sm:flex-wrap sm:gap-3 sm:px-4 sm:py-3 sm:text-sm"
    >
      <WifiOff size={16} className="shrink-0 text-amber-300" />
      {/* Short wording on phones, where the full sentence made the bar about
          150px tall and covered the page. */}
      <span className="min-w-0 sm:hidden">
        {offline ? "You are offline." : "Can't reach our servers. Reconnecting..."}
      </span>
      <span className="hidden text-center sm:inline">
        {offline
          ? "You are offline. Some content may be out of date."
          : "We are having trouble reaching our servers. You can keep browsing - we will reconnect automatically."}
      </span>
      <button
        type="button"
        onClick={() => {
          void queryClient.refetchQueries({ type: "active" });
        }}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium transition hover:bg-white/20"
      >
        <RotateCcw size={13} />
        Retry now
      </button>
    </div>
  );
}

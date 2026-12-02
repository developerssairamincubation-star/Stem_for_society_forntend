import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_URL } from "../Constants";
import { reportApiFailure, reportApiSuccess } from "./connectivity";
import { newCorrelationId, normalizeError } from "./errors";
import { reportError } from "./observability";
import { UserAuthResponse } from "./types";

/** Requests that hang forever look identical to a frozen UI. Cap them. */
const REQUEST_TIMEOUT_MS = 20_000;

const AUTH_STORAGE_KEYS = ["studentAuth", "partnerAuth", "adminAuth"] as const;

/**
 * React Query cache key -> localStorage key.
 *
 * These two names disagree only for the student ("auth" vs "studentAuth"),
 * which is why the fallback below used to be hardcoded to "studentAuth" - and
 * so partner and admin had no fallback at all. On a hard refresh, any request
 * firing before the auth query reseeded the cache went out with no token,
 * came back 401, and logged the user straight out.
 */
const STORAGE_KEY_FOR_QUERY_KEY: Record<string, string> = {
  auth: "studentAuth",
  partnerAuth: "partnerAuth",
  adminAuth: "adminAuth",
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /**
       * Retry only what can plausibly succeed on a second attempt. The default
       * policy retries everything three times, which turns a 404 into four
       * requests and delays the error the user is waiting for.
       */
      retry: (failureCount, error) =>
        normalizeError(error).retryable && failureCount < 2,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
    mutations: {
      // Mutations are rarely idempotent - never replay them automatically.
      retry: false,
    },
  },
  /* Every failed query and mutation reaches observability, whatever the
     call site does about it visually. */
  queryCache: new QueryCache({
    onError: (error, query) => {
      reportError(error, {
        source: "query",
        extra: { queryKey: JSON.stringify(query.queryKey).slice(0, 200) },
      });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      reportError(error, {
        source: "mutation",
        extra: {
          mutationKey: mutation.options.mutationKey
            ? JSON.stringify(mutation.options.mutationKey).slice(0, 200)
            : "anonymous",
        },
      });
    },
  }),
});

/** Where each role signs in again after its session ends. */
const SIGN_IN_PATH_FOR_QUERY_KEY: Record<string, string> = {
  auth: "/login",
  partnerAuth: "/partner/signin",
  adminAuth: "/admin/signin",
};

function removeStoredKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage may be unavailable; nothing else to do */
  }
}

function endGoogleSession() {
  // A leftover Google session would sign the next person straight back in.
  // Loaded on demand so the Supabase SDK stays out of the first page load.
  void import("./supabase")
    .then(({ endSupabaseSession }) => endSupabaseSession())
    .catch(() => {
      /* chunk failed to load; nothing else to do */
    });
}

/**
 * End one role's session in this browser and leave the others alone.
 *
 * Signing in or out as a student used to wipe the admin and partner sessions
 * too, so anyone who checked the public site as a student had to sign in to
 * the dashboard again.
 */
export function clearRoleSession(queryKeyName: string) {
  const storageKey = STORAGE_KEY_FOR_QUERY_KEY[queryKeyName];
  if (storageKey) removeStoredKey(storageKey);
  if (queryKeyName === "partnerAuth") removeStoredKey("partnerLastActive");
  if (queryKeyName === "adminAuth") removeStoredKey("adminLastActive");
  // Only students sign in with Google.
  if (queryKeyName === "auth") endGoogleSession();
}

/** Every role at once: for a full "sign out of this computer". */
export function clearAuthStorage() {
  for (const key of AUTH_STORAGE_KEYS) removeStoredKey(key);
  removeStoredKey("partnerLastActive");
  removeStoredKey("adminLastActive");
  endGoogleSession();
}

const api = (queryKeyName: string = "auth") => {
  const api = axios.create({
    baseURL: API_URL,
    timeout: REQUEST_TIMEOUT_MS,
  });

  api.interceptors.request.use((config) => {
    // First try to get token from React Query cache
    let token = queryClient.getQueryData<UserAuthResponse>([
      queryKeyName,
    ])?.token;

    // Fallback to localStorage if not in cache, using the key that belongs to
    // whichever role this client was created for.
    if (!token) {
      const storageKey = STORAGE_KEY_FOR_QUERY_KEY[queryKeyName];
      const stored = storageKey ? localStorage.getItem(storageKey) : null;
      if (stored && storageKey) {
        try {
          const parsed = JSON.parse(stored);
          token = parsed.token;
        } catch {
          // Invalid JSON in localStorage
          localStorage.removeItem(storageKey);
          token = null;
        }
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    /**
     * Lets a backend log line and its Sentry event be matched to the
     * reference id the user sees (normalizeError reuses this id).
     *
     * On by default: the API admits "X-Correlation-Id" in its CORS
     * allowedHeaders (main and version-3). Set
     * VITE_SEND_CORRELATION_HEADER=false only for an API older than that,
     * where the unknown header would fail preflight on every request.
     */
    if (import.meta.env.VITE_SEND_CORRELATION_HEADER !== "false") {
      config.headers["X-Correlation-Id"] = newCorrelationId();
    }

    return config;
  });

  api.interceptors.response.use(
    (response) => {
      reportApiSuccess();
      return response;
    },
    (error) => {
      const appError = normalizeError(error);
      reportApiFailure(appError.kind);

      // A 401 from a sign-in endpoint means the submitted credentials were
      // rejected, not that an existing session lapsed. Treating it as expiry
      // bounces the visitor off the very form they are using.
      const isSignInRequest = /\/auth\/sign-in\/?$/.test(
        error?.config?.url ?? "",
      );

      if (appError.kind === "unauthorized" && !isSignInRequest) {
        // Drop only the session that was refused. Clearing every role meant an
        // expired admin token also signed the partner and student out.
        queryClient.clear();
        clearRoleSession(queryKeyName);

        // Redirecting while already on a sign-in screen produces a reload loop.
        const path = window.location.pathname;
        const onAuthScreen = /\/(login|signin|signup)/i.test(path);

        if (!onAuthScreen) {
          const returnTo = encodeURIComponent(
            `${path}${window.location.search}${window.location.hash}`,
          );
          // Admins and partners go back to their own sign-in page. Everyone
          // used to be sent to the student /login, which cannot sign them in.
          const signInPath =
            SIGN_IN_PATH_FOR_QUERY_KEY[queryKeyName] ?? "/login";
          window.location.href = `${signInPath}?returnTo=${returnTo}&reason=expired`;
        }
      }

      return Promise.reject(error);
    },
  );

  return api;
};
export { api };

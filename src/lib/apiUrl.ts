const LOCAL_DEFAULT = "http://localhost:3001";

/**
 * Turn the configured backend address into an absolute base URL.
 *
 * Production once shipped VITE_BACKEND_URL as a bare host
 * ("stem-for-society-backend.vercel.app"). Axios treats a value without a
 * scheme as a path, so every call went to the website itself: GETs came back
 * as the site's HTML (empty lists, "Course not found") and every POST failed
 * with 405. A missing scheme is a typo, never an intent, so it is repaired
 * here instead of taking the whole site down.
 */
export function normaliseApiUrl(raw: string | undefined | null): string {
  let value = (raw ?? "").trim();

  // A dashboard keeps pasted quotes literally; see stripQuotes in env.ts.
  if (
    value.length >= 2 &&
    ((value.startsWith(`"`) && value.endsWith(`"`)) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    value = value.slice(1, -1).trim();
  }

  if (value === "") return LOCAL_DEFAULT;

  if (!/^https?:\/\//i.test(value)) {
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(value);
    value = `${isLocal ? "http" : "https"}://${value.replace(/^\/+/, "")}`;
  }

  // "https://api.example.com/" + "/trainings" would request "//trainings".
  return value.replace(/\/+$/, "");
}

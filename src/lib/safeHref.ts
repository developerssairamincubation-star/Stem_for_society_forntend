/**
 * Makes a link that came from user data safe to put in href or window.open.
 *
 * Partners, blog authors and course data supply these links (meeting links,
 * LinkedIn profiles, references). React 18 still renders `javascript:` hrefs,
 * so one crafted value could run script for whoever clicked it - including an
 * admin reviewing a blog. Only http, https and mailto get through.
 *
 * A bare address such as "meet.google.com/abc" gets https:// added; before,
 * the browser treated it as a path on this site and the link went nowhere.
 * Anything else returns undefined, so callers show plain text instead.
 */
const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

export function safeHref(raw: string | null | undefined): string | undefined {
  if (typeof raw !== "string") return undefined;
  const value = raw.trim();
  if (!value) return undefined;

  const candidate = HAS_SCHEME.test(value)
    ? value
    : value.startsWith("//")
      ? `https:${value}`
      : `https://${value}`;

  try {
    const url = new URL(candidate);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) return undefined;
    // A web link needs a real host; "https://" alone or "http:foo" is not one.
    if (url.protocol !== "mailto:" && !url.hostname.includes(".")) {
      return url.hostname === "localhost" ? url.href : undefined;
    }
    return url.href;
  } catch {
    return undefined;
  }
}

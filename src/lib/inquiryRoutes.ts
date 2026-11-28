import type { InquiryKind } from "../types/inquiry";

/**
 * Where each kind of inquiry is listed in the admin. Institution plan
 * inquiries have their own page; Partner With Us registrations are a tab on
 * the Partners page. The detail page (/admin/inquiries/:id) is shared.
 */
export const INQUIRY_LIST_PATHS: Record<InquiryKind, string> = {
  institution: "/admin/institutions",
  partner: "/admin/partners?tab=registrations",
};

export function inquiryDetailPath(id: string): string {
  return `/admin/inquiries/${id}`;
}

/**
 * Search-param prefix for the Partner With Us registrations list, so its
 * filters (rstatus, rowner, rfrom, rto, rq, rpage) do not collide with the
 * registered-partners list's own `status` param on the same page.
 */
export const PARTNER_REGISTRATIONS_PARAM_PREFIX = "r";

const LEGACY_LIST_PARAMS = [
  "plan",
  "status",
  "owner",
  "from",
  "to",
  "q",
  "page",
] as const;

/**
 * Where an old /admin/inquiries?kind=...&status=... link now goes, keeping
 * its filters: institution inquiries (the default) on /admin/institutions,
 * Partner With Us ones on the Partners page's registrations tab with the
 * prefixed params. Unknown params, and `plan` for partners, are dropped.
 */
export function legacyInquiriesRedirect(search: URLSearchParams): string {
  const isPartner = search.get("kind") === "partner";
  const next = new URLSearchParams();
  if (isPartner) next.set("tab", "registrations");
  for (const name of LEGACY_LIST_PARAMS) {
    const value = search.get(name);
    if (!value || (isPartner && name === "plan")) continue;
    next.set(
      isPartner ? `${PARTNER_REGISTRATIONS_PARAM_PREFIX}${name}` : name,
      value,
    );
  }
  const query = next.toString();
  const base = isPartner ? "/admin/partners" : INQUIRY_LIST_PATHS.institution;
  return query ? `${base}?${query}` : base;
}

/**
 * Inquiries from the Institution page and the Partner With Us page, as the
 * admin API returns them. One place for these types so the public forms, the
 * admin list, the detail page and the schedule all agree on the contract.
 */

export const INQUIRY_KINDS = ["institution", "partner"] as const;
export type InquiryKind = (typeof INQUIRY_KINDS)[number];

export const INQUIRY_STATUSES = [
  "new",
  "in_progress",
  "contacted",
  "completed",
  "closed",
] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

/** Plan ids match src/sfs/data/trainingPlans.ts, plus the custom-needs form. */
export const INQUIRY_PLANS = [
  "foundation",
  "career-launch",
  "leadership-thinking",
  "innovator-entrepreneur",
  "custom",
] as const;
export type InquiryPlan = (typeof INQUIRY_PLANS)[number];

export const PREFERRED_TIMES = [
  "10:30 AM",
  "11:30 AM",
  "12:30 PM",
  "3:30 PM",
  "4:30 PM",
  "5:30 PM",
] as const;
export type PreferredTime = (typeof PREFERRED_TIMES)[number];

export type Inquiry = {
  id: string;
  kind: InquiryKind;
  plan: InquiryPlan | null;
  status: InquiryStatus;
  name: string | null;
  designation: string | null;
  department: string | null;
  organisationName: string | null;
  organisationType: string | null;
  website: string | null;
  email: string;
  phone: string;
  countryCode: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  collaborationInterest: string | null;
  activities: string | null;
  preferredDate: string | null;
  preferredTime: string | null;
  message: string | null;
  sourcePage: string | null;
  assignedAdminId: string | null;
  assignedAdminName: string | null;
  convertedPartnerId: string | null;
  followUpAt: string | null;
  createdAt: string;
  updatedAt: string | null;
};

export const INQUIRY_ACTIONS = [
  "received",
  "status",
  "assigned",
  "follow_up",
  "note",
] as const;
export type InquiryAction = (typeof INQUIRY_ACTIONS)[number];

export type InquiryActivity = {
  id: string;
  action: InquiryAction;
  fromValue: string | null;
  toValue: string | null;
  note: string | null;
  adminId: string | null;
  adminName: string | null;
  createdAt: string;
};

export type InquiryWithActivity = Inquiry & { activity: InquiryActivity[] };

export type InquiryListResponse = {
  data: Inquiry[];
  page: number;
  pageSize: number;
  total: number;
};

export type InquirySummary = {
  byKind: Record<InquiryKind, number>;
  byPlan: Record<InquiryPlan, number>;
  byStatus: Record<InquiryStatus, number>;
  overdueFollowUps: number;
  /**
   * Added for the dashboard and the per-kind pages. Optional: an older API
   * does not send them, and every reader must fall back gracefully.
   */
  byKindStatus?: Record<InquiryKind, Record<InquiryStatus, number>>;
  overdueByKind?: Record<InquiryKind, number>;
  /** Created in the last 30 days, per kind. */
  last30DaysByKind?: Record<InquiryKind, number>;
  /** Partner With Us inquiries whose sender went on to register as a partner. */
  convertedPartners?: number;
};

export type InquiryOwner = { id: string; name: string };

export type InquiryListFilters = {
  kind: InquiryKind;
  plan?: InquiryPlan;
  status?: InquiryStatus;
  owner?: string;
  from?: string;
  to?: string;
  q?: string;
  page: number;
  pageSize: number;
};

export type InquiryUpdateBody = {
  status?: InquiryStatus;
  assignedAdminId?: string | null;
  followUpAt?: string | null;
};

/* ---------------------------------------------------------- public forms */

export type InstitutionInquiryBody = {
  plan: InquiryPlan;
  name: string;
  designation: string;
  institute: string;
  department?: string;
  phone: string;
  email: string;
  address?: string;
  state?: string;
  city?: string;
  preferredDate?: string;
  preferredTime?: PreferredTime;
  message?: string;
  sourcePage?: string;
  faxNumber?: string;
};

export type PartnerInquiryBody = {
  organisationName: string;
  organisationType: string;
  email: string;
  countryCode: string;
  phone: string;
  website?: string;
  collaborationInterest: string;
  activities: string;
  location?: string;
  details: string;
  sourcePage?: string;
  faxNumber?: string;
};

export type InquiryCreatedResponse = { message: string; data: { id: string } };

/* ------------------------------------------------------------- display */

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: "New",
  in_progress: "In progress",
  contacted: "Contacted",
  completed: "Completed",
  closed: "Closed",
};

export const INQUIRY_STATUS_COLORS: Record<InquiryStatus, string> = {
  new: "blue",
  in_progress: "yellow",
  contacted: "grape",
  completed: "green",
  closed: "gray",
};

export function isInquiryStatus(value: unknown): value is InquiryStatus {
  return (
    typeof value === "string" &&
    (INQUIRY_STATUSES as readonly string[]).includes(value)
  );
}

export function isInquiryPlan(value: unknown): value is InquiryPlan {
  return (
    typeof value === "string" &&
    (INQUIRY_PLANS as readonly string[]).includes(value)
  );
}

export function isInquiryKind(value: unknown): value is InquiryKind {
  return (
    typeof value === "string" &&
    (INQUIRY_KINDS as readonly string[]).includes(value)
  );
}

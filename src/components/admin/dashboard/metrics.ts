/**
 * Pure calculations behind the admin dashboard's Metrics area. No React, no
 * fetching: the page hands in what it loaded and renders what comes back, so
 * every figure here can be unit tested.
 *
 * Several summary fields are optional (an older API does not send them). A
 * figure that cannot be worked out is returned as null and the UI shows a dash
 * rather than a misleading 0.
 */
import {
  ApprovalFields,
  getApprovalStatus,
} from "../../../lib/approvalStatus";
import {
  ACADEMY_SKILLS,
  AcademySkill,
  academySkillOf,
} from "../../../lib/courseCategories";
import {
  INQUIRY_KINDS,
  INQUIRY_PLANS,
  InquiryKind,
  InquiryPlan,
  InquiryStatus,
  InquirySummary,
} from "../../../types/inquiry";

/* ----------------------------------------------------------- inquiries */

function otherKind(kind: InquiryKind): InquiryKind {
  return INQUIRY_KINDS.find((k) => k !== kind) ?? kind;
}

/**
 * Status counts for one kind. Uses byKindStatus when the API sends it; an
 * older API only has the combined byStatus, which is still exact when the
 * other kind has no inquiries at all. Otherwise null (unknown).
 */
export function kindStatusCounts(
  summary: InquirySummary,
  kind: InquiryKind,
): Record<InquiryStatus, number> | null {
  const perKind = summary.byKindStatus?.[kind];
  if (perKind) return perKind;
  if ((summary.byKind?.[otherKind(kind)] ?? 0) === 0) return summary.byStatus;
  return null;
}

/** Overdue follow-ups for one kind, with the same single-kind fallback. */
export function kindOverdue(
  summary: InquirySummary,
  kind: InquiryKind,
): number | null {
  const perKind = summary.overdueByKind?.[kind];
  if (typeof perKind === "number") return perKind;
  if ((summary.byKind?.[otherKind(kind)] ?? 0) === 0) {
    return summary.overdueFollowUps ?? 0;
  }
  return null;
}

export type InquiryKindMetrics = {
  total: number;
  new: number | null;
  /** In progress + Contacted. */
  inProgress: number | null;
  completed: number | null;
  overdue: number | null;
  last30Days: number | null;
};

export function inquiryKindMetrics(
  summary: InquirySummary,
  kind: InquiryKind,
): InquiryKindMetrics {
  const status = kindStatusCounts(summary, kind);
  const last30 = summary.last30DaysByKind?.[kind];
  return {
    total: summary.byKind?.[kind] ?? 0,
    new: status ? (status.new ?? 0) : null,
    inProgress: status
      ? (status.in_progress ?? 0) + (status.contacted ?? 0)
      : null,
    completed: status ? (status.completed ?? 0) : null,
    overdue: kindOverdue(summary, kind),
    last30Days: typeof last30 === "number" ? last30 : null,
  };
}

/**
 * Share of `part` in `total` as a whole-number percentage. A total of 0 (or
 * less) is 0%, never NaN or Infinity; the result is capped to 0-100.
 */
export function conversionRate(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const rate = Math.round((part / total) * 100);
  return Math.min(100, Math.max(0, rate));
}

export type PartnerConversion = {
  converted: number | null;
  /** Percentage of Partner With Us registrations that became partners. */
  rate: number | null;
};

export function partnerConversion(summary: InquirySummary): PartnerConversion {
  const converted = summary.convertedPartners;
  if (typeof converted !== "number") return { converted: null, rate: null };
  return {
    converted,
    rate: conversionRate(converted, summary.byKind?.partner ?? 0),
  };
}

export type PlanCount = { plan: InquiryPlan; count: number };

/** Every plan in a fixed order (Custom needs last), missing ones as 0. */
export function planBreakdown(summary: InquirySummary): PlanCount[] {
  return INQUIRY_PLANS.map((plan) => ({
    plan,
    count: summary.byPlan?.[plan] ?? 0,
  }));
}

/* ------------------------------------------------------------- courses */

type DateLike = Date | string | number | null | undefined;

export type DashboardCourse = ApprovalFields & {
  academySkill?: string | null;
  courseType?: string | null;
  category?: string | null;
  startDate?: DateLike;
  endDate?: DateLike;
  enrolments?: readonly unknown[] | null;
};

function toTime(value: DateLike): number | null {
  if (value === null || value === undefined || value === "") return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * A course has ended once its end date (or, without one, its start date) is
 * before today. A course ending today still counts as upcoming/running, and
 * one with no dates is not known to have ended.
 */
export function isCourseEnded(course: DashboardCourse, now: Date): boolean {
  const last = toTime(course.endDate) ?? toTime(course.startDate);
  if (last === null) return false;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  return last < startOfToday.getTime();
}

export type ProgrammeMetrics = {
  skill: AcademySkill;
  /** Approved courses that have not ended. */
  upcomingApproved: number;
  pending: number;
  /** Enrolments across every course of the programme. */
  enrolments: number;
  total: number;
};

export type ProgrammeSummary = {
  programmes: ProgrammeMetrics[];
  /** Courses without a valid programme (academySkillOf is null). */
  needsProgramme: number;
};

export function programmeMetrics(
  courses: readonly DashboardCourse[] | null | undefined,
  now: Date,
): ProgrammeSummary {
  const programmes: ProgrammeMetrics[] = ACADEMY_SKILLS.map((skill) => ({
    skill,
    upcomingApproved: 0,
    pending: 0,
    enrolments: 0,
    total: 0,
  }));
  let needsProgramme = 0;

  for (const course of courses ?? []) {
    const skill = academySkillOf(course);
    const row = programmes.find((p) => p.skill === skill);
    if (!row) {
      needsProgramme += 1;
      continue;
    }
    const status = getApprovalStatus(course);
    row.total += 1;
    row.enrolments += course.enrolments?.length ?? 0;
    if (status === "pending") row.pending += 1;
    if (status === "approved" && !isCourseEnded(course, now)) {
      row.upcomingApproved += 1;
    }
  }

  return { programmes, needsProgramme };
}

/* ---------------------------------------------------------------- links */

export const DASHBOARD_LINKS = {
  institutions: "/admin/institutions",
  partnerRegistrations: "/admin/partners?tab=registrations",
  partners: "/admin/partners",
  partnersPending: "/admin/partners?status=pending",
  trainings: "/admin/trainings",
  trainingsPending: "/admin/trainings?status=pending",
} as const;

/** Admin trainings filtered by programme; null means "Needs programme". */
export function trainingsBySkillPath(skill: AcademySkill | null): string {
  return `/admin/trainings?skill=${skill ? encodeURIComponent(skill) : "none"}`;
}

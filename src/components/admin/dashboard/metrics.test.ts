import { describe, expect, it } from "vitest";
import type { InquirySummary } from "../../../types/inquiry";
import {
  conversionRate,
  inquiryKindMetrics,
  isCourseEnded,
  partnerConversion,
  planBreakdown,
  programmeMetrics,
  trainingsBySkillPath,
  type DashboardCourse,
} from "./metrics";

const NOW = new Date(2026, 10, 29, 12, 0, 0);

function summary(overrides: Partial<InquirySummary> = {}): InquirySummary {
  return {
    byKind: { institution: 10, partner: 4 },
    byPlan: {
      foundation: 3,
      "career-launch": 2,
      "leadership-thinking": 1,
      "innovator-entrepreneur": 0,
      custom: 4,
    },
    byStatus: { new: 5, in_progress: 3, contacted: 2, completed: 3, closed: 1 },
    overdueFollowUps: 2,
    ...overrides,
  };
}

describe("conversionRate", () => {
  it("is 0% when there is nothing to convert (no divide-by-zero)", () => {
    expect(conversionRate(0, 0)).toBe(0);
    expect(conversionRate(3, 0)).toBe(0);
    expect(conversionRate(Number.NaN, 5)).toBe(0);
  });

  it("rounds to a whole percentage and caps at 100", () => {
    expect(conversionRate(1, 3)).toBe(33);
    expect(conversionRate(2, 4)).toBe(50);
    expect(conversionRate(9, 4)).toBe(100);
  });
});

describe("partnerConversion", () => {
  it("is unknown when the API does not send convertedPartners", () => {
    expect(partnerConversion(summary())).toEqual({ converted: null, rate: null });
  });

  it("divides by the partner registrations", () => {
    expect(partnerConversion(summary({ convertedPartners: 1 }))).toEqual({
      converted: 1,
      rate: 25,
    });
  });

  it("is 0% with no registrations", () => {
    const s = summary({
      byKind: { institution: 10, partner: 0 },
      convertedPartners: 0,
    });
    expect(partnerConversion(s)).toEqual({ converted: 0, rate: 0 });
  });
});

describe("inquiryKindMetrics", () => {
  it("reads the per-kind fields when the API sends them", () => {
    const s = summary({
      byKindStatus: {
        institution: { new: 4, in_progress: 2, contacted: 1, completed: 2, closed: 1 },
        partner: { new: 1, in_progress: 1, contacted: 1, completed: 1, closed: 0 },
      },
      overdueByKind: { institution: 2, partner: 0 },
      last30DaysByKind: { institution: 6, partner: 3 },
    });
    expect(inquiryKindMetrics(s, "institution")).toEqual({
      total: 10,
      new: 4,
      inProgress: 3,
      completed: 2,
      overdue: 2,
      last30Days: 6,
    });
    expect(inquiryKindMetrics(s, "partner").new).toBe(1);
  });

  it("hides per-kind figures an older API cannot split", () => {
    expect(inquiryKindMetrics(summary(), "institution")).toEqual({
      total: 10,
      new: null,
      inProgress: null,
      completed: null,
      overdue: null,
      last30Days: null,
    });
  });

  it("uses the combined totals when only one kind has inquiries", () => {
    const s = summary({ byKind: { institution: 14, partner: 0 } });
    expect(inquiryKindMetrics(s, "institution")).toMatchObject({
      new: 5,
      inProgress: 5,
      completed: 3,
      overdue: 2,
    });
  });
});

describe("planBreakdown", () => {
  it("lists every plan in order with Custom needs last", () => {
    const rows = planBreakdown(summary());
    expect(rows.map((r) => r.plan)).toEqual([
      "foundation",
      "career-launch",
      "leadership-thinking",
      "innovator-entrepreneur",
      "custom",
    ]);
    expect(rows[4].count).toBe(4);
  });
});

describe("programmeMetrics", () => {
  const approved = { approvalStatus: "approved" } as const;
  const courses: DashboardCourse[] = [
    // Industry Skills: one upcoming approved, one ended approved, one pending.
    { ...approved, courseType: "Skill Development", category: "Industry Skills", endDate: "2026-12-10", enrolments: [{}, {}] },
    { ...approved, courseType: "Skill Development", category: "Industry Skills", endDate: "2026-01-10", enrolments: [{}] },
    { approvalStatus: "pending", courseType: "Skill Development", category: "Industry Skills" },
    // Professional Skills via academySkill, rejected: counts nowhere but enrolments/total.
    { approvalStatus: "rejected", academySkill: "Professional Skills", enrolments: [{}] },
    // Finishing School via a level; older backend: approvedBy means approved. No dates = not ended.
    { approvedBy: "admin-1", courseType: "Finishing School", category: "Undergraduate" },
    // Ends today: still upcoming.
    { ...approved, courseType: "Finishing School", category: "Class 8 - 10", endDate: new Date(2026, 10, 29) },
    // Needs programme: free-text category and none at all.
    { ...approved, courseType: "Skill Development", category: "Coding", enrolments: [{}] },
    { approvalStatus: "pending" },
  ];

  it("counts upcoming approved, pending and enrolments per programme", () => {
    const { programmes, needsProgramme } = programmeMetrics(courses, NOW);
    expect(programmes).toEqual([
      { skill: "Industry Skills", upcomingApproved: 1, pending: 1, enrolments: 3, total: 3 },
      { skill: "Professional Skills", upcomingApproved: 0, pending: 0, enrolments: 1, total: 1 },
      { skill: "Finishing School", upcomingApproved: 2, pending: 0, enrolments: 0, total: 2 },
    ]);
    expect(needsProgramme).toBe(2);
  });

  it("returns all three programmes at zero for no courses", () => {
    const { programmes, needsProgramme } = programmeMetrics(undefined, NOW);
    expect(programmes.map((p) => p.skill)).toEqual([
      "Industry Skills",
      "Professional Skills",
      "Finishing School",
    ]);
    expect(programmes.every((p) => p.total === 0 && p.enrolments === 0)).toBe(true);
    expect(needsProgramme).toBe(0);
  });

  it("falls back to the start date when there is no end date", () => {
    expect(isCourseEnded({ startDate: "2026-11-01" }, NOW)).toBe(true);
    expect(isCourseEnded({ startDate: "2026-12-01" }, NOW)).toBe(false);
    expect(isCourseEnded({ endDate: "not a date" }, NOW)).toBe(false);
  });
});

describe("trainingsBySkillPath", () => {
  it("encodes the programme and uses none for Needs programme", () => {
    expect(trainingsBySkillPath("Industry Skills")).toBe(
      "/admin/trainings?skill=Industry%20Skills",
    );
    expect(trainingsBySkillPath(null)).toBe("/admin/trainings?skill=none");
  });
});

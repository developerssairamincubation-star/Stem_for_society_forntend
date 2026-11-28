import { describe, expect, it } from "vitest";
import { countByApprovalStatus, getApprovalStatus } from "./approvalStatus";

describe("getApprovalStatus", () => {
  it("uses approvalStatus when the backend sends it", () => {
    expect(getApprovalStatus({ approvalStatus: "rejected", approvedBy: null })).toBe("rejected");
    expect(getApprovalStatus({ approvalStatus: "pending", approvedBy: "admin-1" })).toBe("pending");
    expect(getApprovalStatus({ approvalStatus: "approved" })).toBe("approved");
  });

  it("falls back to approvedBy for an older backend", () => {
    expect(getApprovalStatus({ approvedBy: "admin-1" })).toBe("approved");
    expect(getApprovalStatus({ approvedBy: null })).toBe("pending");
    expect(getApprovalStatus({})).toBe("pending");
  });

  it("ignores an unknown approvalStatus value", () => {
    expect(getApprovalStatus({ approvalStatus: "archived", approvedBy: "admin-1" })).toBe("approved");
    expect(getApprovalStatus({ approvalStatus: null, approvedBy: null })).toBe("pending");
  });

  it("treats a missing record as pending", () => {
    expect(getApprovalStatus(undefined)).toBe("pending");
    expect(getApprovalStatus(null)).toBe("pending");
  });
});

describe("countByApprovalStatus", () => {
  it("counts each state, with the fallback applied", () => {
    expect(
      countByApprovalStatus([
        { approvalStatus: "approved" },
        { approvedBy: "a" },
        { approvedBy: null },
        { approvalStatus: "rejected" },
      ]),
    ).toEqual({ pending: 1, approved: 2, rejected: 1 });
    expect(countByApprovalStatus(undefined)).toEqual({ pending: 0, approved: 0, rejected: 0 });
  });
});

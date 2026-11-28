/**
 * Approval state for partners and courses.
 *
 * Newer backends send `approvalStatus`. Older ones only send `approvedBy`, which
 * cannot express "rejected" - so without the field a record is approved when it
 * has an approver and pending otherwise. Every screen goes through this one
 * helper so they cannot disagree.
 */

export const APPROVAL_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export type ApprovalFields = {
  approvalStatus?: ApprovalStatus | string | null;
  approvedBy?: string | null;
};

export function isApprovalStatus(value: unknown): value is ApprovalStatus {
  return (
    typeof value === "string" &&
    (APPROVAL_STATUSES as readonly string[]).includes(value)
  );
}

export function getApprovalStatus(
  record: ApprovalFields | null | undefined,
): ApprovalStatus {
  if (!record) return "pending";
  if (isApprovalStatus(record.approvalStatus)) return record.approvalStatus;
  return record.approvedBy ? "approved" : "pending";
}

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

/** Mantine colours: Pending yellow, Approved green, Rejected red. */
export const APPROVAL_STATUS_COLORS: Record<ApprovalStatus, string> = {
  pending: "yellow",
  approved: "green",
  rejected: "red",
};

export function countByApprovalStatus(
  records: readonly ApprovalFields[] | null | undefined,
): Record<ApprovalStatus, number> {
  const counts: Record<ApprovalStatus, number> = {
    pending: 0,
    approved: 0,
    rejected: 0,
  };
  for (const record of records ?? []) counts[getApprovalStatus(record)] += 1;
  return counts;
}

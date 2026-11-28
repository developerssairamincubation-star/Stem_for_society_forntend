import { Badge, BadgeProps } from "@mantine/core";
import {
  APPROVAL_STATUS_COLORS,
  APPROVAL_STATUS_LABELS,
  ApprovalFields,
  getApprovalStatus,
} from "../lib/approvalStatus";

type Props = { record: ApprovalFields | null | undefined } & Omit<
  BadgeProps,
  "color" | "children"
>;

/** Pending (yellow), Approved (green) or Rejected (red), for partners and courses. */
export default function ApprovalBadge({ record, ...badgeProps }: Props) {
  const status = getApprovalStatus(record);
  return (
    <Badge
      variant="light"
      size="sm"
      {...badgeProps}
      color={APPROVAL_STATUS_COLORS[status]}
    >
      {APPROVAL_STATUS_LABELS[status]}
    </Badge>
  );
}

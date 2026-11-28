import { Skeleton, Text } from "@mantine/core";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import {
  APPROVAL_STATUS_LABELS,
  APPROVAL_STATUSES,
  ApprovalStatus,
} from "../../../lib/approvalStatus";
import { cn } from "../../../lib/utils";
import {
  DASHBOARD_LINKS,
  ProgrammeSummary,
  trainingsBySkillPath,
} from "./metrics";
import {
  MetricFigure,
  MetricsCard,
  MetricsUnavailable,
} from "./MetricsCard";

type ProgrammeProps = {
  summary: ProgrammeSummary;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
};

/** Courses by Our Academy programme, plus the courses still missing one. */
export function ProgrammeMetricsCard({
  summary,
  loading,
  error,
  onRetry,
}: ProgrammeProps) {
  return (
    <MetricsCard
      title="Courses by programme"
      subtitle="Our Academy: upcoming approved, pending and enrolments"
      icon={GraduationCap}
      color="green"
      link={DASHBOARD_LINKS.trainings}
    >
      {error ? (
        <MetricsUnavailable message="Course figures could not be loaded." onRetry={onRetry} />
      ) : (
        <div className="space-y-3">
          {summary.programmes.map((p) => (
            <div key={p.skill} className="rounded-lg border border-gray-100 p-3">
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <Link
                  to={trainingsBySkillPath(p.skill)}
                  className="text-sm font-semibold text-gray-900 hover:text-blue-600 hover:underline truncate"
                >
                  {p.skill}
                </Link>
                {!loading && (
                  <Text size="xs" c="dimmed" className="whitespace-nowrap">
                    {p.total.toLocaleString()} {p.total === 1 ? "course" : "courses"}
                  </Text>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <MetricFigure label="Upcoming" value={p.upcomingApproved} loading={loading} />
                <MetricFigure
                  label="Pending"
                  value={p.pending}
                  loading={loading}
                  tone={p.pending > 0 ? "warning" : "default"}
                />
                <MetricFigure label="Enrolments" value={p.enrolments} loading={loading} />
              </div>
            </div>
          ))}

          <Link
            to={trainingsBySkillPath(null)}
            className={cn(
              "flex items-center justify-between gap-2 rounded-lg p-3 transition-colors",
              summary.needsProgramme > 0
                ? "bg-orange-50 hover:bg-orange-100"
                : "bg-gray-50 hover:bg-gray-100",
            )}
          >
            <div className="min-w-0">
              <Text size="sm" fw={600} className="text-gray-900">
                Needs programme
              </Text>
              <Text size="xs" c="dimmed">
                Older courses without a valid Our Academy programme
              </Text>
            </div>
            {loading ? (
              <Skeleton height={24} width={32} />
            ) : (
              <Text
                size="xl"
                fw={700}
                className={summary.needsProgramme > 0 ? "text-orange-600" : "text-gray-900"}
              >
                {summary.needsProgramme.toLocaleString()}
              </Text>
            )}
          </Link>
        </div>
      )}
    </MetricsCard>
  );
}

type ApprovalRow = {
  label: string;
  link: string;
  pendingLink: string;
  counts: Record<ApprovalStatus, number>;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
};

const STATUS_BAR: Record<ApprovalStatus, string> = {
  pending: "bg-yellow-400",
  approved: "bg-green-500",
  rejected: "bg-red-500",
};

const STATUS_TONE = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
} as const;

function ApprovalBreakdown({ row }: { row: ApprovalRow }) {
  const total = APPROVAL_STATUSES.reduce((sum, s) => sum + row.counts[s], 0);
  return (
    <div className="rounded-lg border border-gray-100 p-3">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <Link
          to={row.link}
          className="text-sm font-semibold text-gray-900 hover:text-blue-600 hover:underline"
        >
          {row.label}
        </Link>
        {!row.loading && !row.error && (
          <Text size="xs" c="dimmed">
            {total.toLocaleString()} total
          </Text>
        )}
      </div>
      {row.error ? (
        <MetricsUnavailable
          message={`${row.label} could not be loaded.`}
          onRetry={row.onRetry}
        />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {APPROVAL_STATUSES.map((status) => (
              <MetricFigure
                key={status}
                label={APPROVAL_STATUS_LABELS[status]}
                value={row.counts[status]}
                loading={row.loading}
                tone={row.counts[status] > 0 ? STATUS_TONE[status] : "default"}
                to={status === "pending" ? row.pendingLink : undefined}
              />
            ))}
          </div>
          {!row.loading && total > 0 && (
            <div
              className="mt-3 flex h-2 overflow-hidden rounded-full bg-gray-100"
              role="presentation"
            >
              {APPROVAL_STATUSES.map((status) =>
                row.counts[status] > 0 ? (
                  <div
                    key={status}
                    className={STATUS_BAR[status]}
                    style={{ width: `${(row.counts[status] / total) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

type ApprovalsProps = {
  partners: Omit<ApprovalRow, "label" | "link" | "pendingLink">;
  courses: Omit<ApprovalRow, "label" | "link" | "pendingLink">;
};

/** Pending / approved / rejected for partners and for courses. */
export function ApprovalMetricsCard({ partners, courses }: ApprovalsProps) {
  return (
    <MetricsCard
      title="Approvals"
      subtitle="Partners and courses by review status"
      icon={ShieldCheck}
      color="teal"
      link={DASHBOARD_LINKS.partnersPending}
      linkLabel="Review pending"
    >
      <div className="space-y-3">
        <ApprovalBreakdown
          row={{
            ...partners,
            label: "Partners",
            link: DASHBOARD_LINKS.partners,
            pendingLink: DASHBOARD_LINKS.partnersPending,
          }}
        />
        <ApprovalBreakdown
          row={{
            ...courses,
            label: "Courses",
            link: DASHBOARD_LINKS.trainings,
            pendingLink: DASHBOARD_LINKS.trainingsPending,
          }}
        />
      </div>
    </MetricsCard>
  );
}

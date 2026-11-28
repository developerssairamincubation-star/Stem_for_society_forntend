import { Skeleton, Text } from "@mantine/core";
import { Building2, Handshake } from "lucide-react";
import { useMemo } from "react";
import { inquiryPlanTitle } from "../../../lib/inquiryPlans";
import type { InquirySummary } from "../../../types/inquiry";
import {
  DASHBOARD_LINKS,
  inquiryKindMetrics,
  partnerConversion,
  planBreakdown,
} from "./metrics";
import {
  MetricFigure,
  MetricGrid,
  MetricsCard,
  MetricsUnavailable,
} from "./MetricsCard";

type SummaryProps = {
  summary: InquirySummary | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
};

const UNAVAILABLE = "Inquiry figures could not be loaded.";

/** Institution inquiries: status figures plus a bar per plan. */
export function InstitutionInquiryMetrics({
  summary,
  loading,
  error,
  onRetry,
}: SummaryProps) {
  const metrics = useMemo(
    () => (summary ? inquiryKindMetrics(summary, "institution") : null),
    [summary],
  );
  const plans = useMemo(
    () => (summary ? planBreakdown(summary) : []),
    [summary],
  );
  const maxPlan = Math.max(0, ...plans.map((p) => p.count));

  return (
    <MetricsCard
      title="Institution inquiries"
      subtitle="Training plan and custom-needs requests"
      icon={Building2}
      color="orange"
      link={DASHBOARD_LINKS.institutions}
    >
      {error && !summary ? (
        <MetricsUnavailable message={UNAVAILABLE} onRetry={onRetry} />
      ) : (
        <div className="space-y-5">
          <MetricGrid>
            <MetricFigure label="Total" value={metrics?.total ?? 0} loading={loading} />
            <MetricFigure label="New" value={metrics?.new ?? null} loading={loading} />
            <MetricFigure
              label="In progress / contacted"
              value={metrics?.inProgress ?? null}
              loading={loading}
            />
            <MetricFigure
              label="Completed"
              value={metrics?.completed ?? null}
              loading={loading}
              tone="success"
            />
            <MetricFigure
              label="Overdue follow-ups"
              value={metrics?.overdue ?? null}
              loading={loading}
              tone={(metrics?.overdue ?? 0) > 0 ? "danger" : "default"}
            />
            <MetricFigure
              label="Last 30 days"
              value={metrics?.last30Days ?? null}
              loading={loading}
            />
          </MetricGrid>

          <div>
            <Text size="xs" c="dimmed" className="uppercase tracking-wide mb-2">
              By plan
            </Text>
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} height={14} />
                ))}
              </div>
            ) : maxPlan === 0 ? (
              <Text size="sm" c="dimmed">
                No institution inquiries yet.
              </Text>
            ) : (
              <ul className="space-y-2">
                {plans.map(({ plan, count }) => (
                  <li
                    key={plan}
                    className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] sm:grid-cols-[minmax(0,11rem)_1fr_2.5rem] items-center gap-2"
                  >
                    <Text size="sm" className="text-gray-700 truncate" title={inquiryPlanTitle(plan) ?? plan}>
                      {inquiryPlanTitle(plan) ?? plan}
                    </Text>
                    <div
                      className="h-2.5 rounded-full bg-gray-100 overflow-hidden"
                      role="presentation"
                    >
                      <div
                        className="h-full rounded-full bg-orange-400"
                        style={{ width: `${(count / maxPlan) * 100}%` }}
                      />
                    </div>
                    <Text size="sm" fw={600} className="text-gray-900 text-right">
                      {count.toLocaleString()}
                    </Text>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </MetricsCard>
  );
}

/** Partner With Us registrations: intake, follow-up and conversion to partners. */
export function PartnerRegistrationMetrics({
  summary,
  loading,
  error,
  onRetry,
}: SummaryProps) {
  const metrics = useMemo(
    () => (summary ? inquiryKindMetrics(summary, "partner") : null),
    [summary],
  );
  const conversion = useMemo(
    () => (summary ? partnerConversion(summary) : null),
    [summary],
  );
  const total = metrics?.total ?? 0;

  return (
    <MetricsCard
      title="Partner With Us registrations"
      subtitle="Organisations asking to partner"
      icon={Handshake}
      color="purple"
      link={DASHBOARD_LINKS.partnerRegistrations}
    >
      {error && !summary ? (
        <MetricsUnavailable message={UNAVAILABLE} onRetry={onRetry} />
      ) : (
        <MetricGrid>
          <MetricFigure label="Total" value={total} loading={loading} />
          <MetricFigure label="New" value={metrics?.new ?? null} loading={loading} />
          <MetricFigure
            label="Last 30 days"
            value={metrics?.last30Days ?? null}
            loading={loading}
          />
          <MetricFigure
            label="Converted to partners"
            value={conversion?.converted ?? null}
            loading={loading}
            tone="success"
          />
          <MetricFigure
            label="Conversion rate"
            value={conversion?.rate == null ? null : `${conversion.rate}%`}
            loading={loading}
            hint={
              conversion?.converted != null
                ? `${conversion.converted.toLocaleString()} of ${total.toLocaleString()}`
                : undefined
            }
          />
          <MetricFigure
            label="Overdue follow-ups"
            value={metrics?.overdue ?? null}
            loading={loading}
            tone={(metrics?.overdue ?? 0) > 0 ? "danger" : "default"}
          />
        </MetricGrid>
      )}
    </MetricsCard>
  );
}

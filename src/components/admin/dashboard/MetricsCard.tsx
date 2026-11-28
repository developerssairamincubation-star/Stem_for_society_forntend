import { Button, Paper, Skeleton, Text } from "@mantine/core";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../../lib/utils";

/** Same tints as the stat cards at the top of the dashboard. */
const ICON_TINTS = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  purple: "bg-purple-50 text-purple-600",
  orange: "bg-orange-50 text-orange-600",
  pink: "bg-pink-50 text-pink-600",
  teal: "bg-teal-50 text-teal-600",
} as const;

export type MetricsColor = keyof typeof ICON_TINTS;

type MetricsCardProps = {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  color: MetricsColor;
  /** The page this block summarises. */
  link: string;
  linkLabel?: string;
  children: ReactNode;
};

/** A dashboard Metrics block: icon, title, a link to its page, then figures. */
export function MetricsCard({
  title,
  subtitle,
  icon: Icon,
  color,
  link,
  linkLabel = "View all",
  children,
}: MetricsCardProps) {
  return (
    <Paper p="lg" withBorder className="rounded-xl h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn("p-2 rounded-lg flex-shrink-0", ICON_TINTS[color])}>
            <Icon size={20} />
          </div>
          <div className="min-w-0">
            <Text fw={600} className="text-gray-900">
              {title}
            </Text>
            {subtitle && (
              <Text size="xs" c="dimmed">
                {subtitle}
              </Text>
            )}
          </div>
        </div>
        <Link
          to={link}
          className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap pt-1"
        >
          {linkLabel} &rarr;
        </Link>
      </div>
      {children}
    </Paper>
  );
}

type MetricFigureProps = {
  label: string;
  /** null = the server does not send this figure yet; shown as a dash. */
  value: number | string | null;
  loading?: boolean;
  hint?: string;
  /** Highlights a figure that needs attention (overdue, pending). */
  tone?: "default" | "warning" | "danger" | "success";
  to?: string;
};

const TONES = {
  default: "text-gray-900",
  warning: "text-orange-600",
  danger: "text-red-600",
  success: "text-green-700",
} as const;

/** One labelled number inside a MetricsCard. */
export function MetricFigure({
  label,
  value,
  loading,
  hint,
  tone = "default",
  to,
}: MetricFigureProps) {
  const body = (
    <>
      <Text size="xs" c="dimmed" className="uppercase tracking-wide leading-tight">
        {label}
      </Text>
      {loading ? (
        <Skeleton height={26} width={48} mt={4} />
      ) : value === null ? (
        <Text
          size="xl"
          fw={700}
          className="text-gray-400"
          title="Not available from the server yet"
        >
          &mdash;
        </Text>
      ) : (
        <Text size="xl" fw={700} className={TONES[tone]}>
          {typeof value === "number" ? value.toLocaleString() : value}
        </Text>
      )}
      {hint && !loading && (
        <Text size="xs" c="dimmed" className="leading-tight">
          {hint}
        </Text>
      )}
    </>
  );

  const className = "block rounded-lg bg-gray-50 p-3 min-w-0";
  return to ? (
    <Link to={to} className={cn(className, "transition-colors hover:bg-gray-100")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/** Grid for MetricFigures: two across on phones, three from small screens up. */
export function MetricGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{children}</div>;
}

/** Shown in place of a block's figures when its request failed. */
export function MetricsUnavailable({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 p-3">
      <Text size="sm" className="text-red-700">
        {message}
      </Text>
      {onRetry && (
        <Button size="xs" variant="subtle" color="red" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

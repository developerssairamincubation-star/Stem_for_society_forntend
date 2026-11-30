import {
  Badge,
  Button,
  Input,
  Pagination,
  Paper,
  Select,
  Skeleton,
  Text,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { useDebouncedValue } from "@mantine/hooks";
import dayjs from "dayjs";
import { Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import Errorbox from "../Errorbox";
import Loading from "../Loading";
import Table from "../Table";
import {
  useInquiries,
  useInquiryOwners,
  useInquirySummary,
} from "../../lib/inquiryApi";
import { inquiryDetailPath } from "../../lib/inquiryRoutes";
import { cn, formatDate, mutationErrorHandler } from "../../lib/utils";
import { inquiryPlanCategory, inquiryPlanTitle } from "../../lib/inquiryPlans";
import {
  INQUIRY_PLANS,
  INQUIRY_STATUSES,
  INQUIRY_STATUS_COLORS,
  INQUIRY_STATUS_LABELS,
  Inquiry,
  InquiryKind,
  InquiryListFilters,
  InquiryPlan,
  InquiryStatus,
  isInquiryPlan,
  isInquiryStatus,
} from "../../types/inquiry";

const PAGE_SIZE = 20;
const DATE_PARAM_FORMAT = "YYYY-MM-DD";

function planTitle(plan: InquiryPlan | null): string {
  return inquiryPlanTitle(plan) ?? "-";
}

const planCategory = inquiryPlanCategory;

function phoneLabel(inquiry: Pick<Inquiry, "phone" | "countryCode">): string {
  const { phone, countryCode } = inquiry;
  if (!countryCode || phone.trim().startsWith("+")) return phone;
  const code = countryCode.startsWith("+") ? countryCode : `+${countryCode}`;
  return `${code} ${phone}`;
}

/** Overdue: a follow-up date in the past on an inquiry still being worked. */
function isFollowUpOverdue(
  inquiry: Pick<Inquiry, "followUpAt" | "status">,
): boolean {
  if (!inquiry.followUpAt) return false;
  if (inquiry.status === "completed" || inquiry.status === "closed")
    return false;
  return dayjs(inquiry.followUpAt).isBefore(dayjs());
}

/** A YYYY-MM-DD search param as a local-midnight Date, or null. */
function parseDateParam(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.toDate() : null;
}

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

type SummaryCardProps = {
  label: string;
  hint?: string | null;
  value: number | undefined;
  loading: boolean;
  active?: boolean;
  tone?: "default" | "danger";
  onClick?: () => void;
};

function SummaryCard({
  label,
  hint,
  value,
  loading,
  active = false,
  tone = "default",
  onClick,
}: SummaryCardProps) {
  const body = (
    <Paper
      p="md"
      withBorder
      className={cn(
        "rounded-xl h-full transition-all duration-200 text-left",
        onClick ? "hover:shadow-md cursor-pointer" : "cursor-default",
        active && "border-blue-500 bg-blue-50",
      )}
    >
      <Text size="xs" c="dimmed" className="uppercase tracking-wide mb-1">
        {label}
      </Text>
      {loading ? (
        <Skeleton height={28} width={60} />
      ) : (
        <Text
          size="xl"
          fw={700}
          className={
            tone === "danger" && value ? "text-red-600" : "text-gray-900"
          }
        >
          {(value ?? 0).toLocaleString()}
        </Text>
      )}
      {hint && (
        <Text size="xs" c="dimmed" className="text-gray-500">
          {hint}
        </Text>
      )}
    </Paper>
  );

  if (!onClick) return body;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="block w-full h-full"
    >
      {body}
    </button>
  );
}

const STATUS_CARDS: InquiryStatus[] = [
  "new",
  "in_progress",
  "contacted",
  "completed",
];

const HEADINGS: Record<InquiryKind, { title: string; subtitle: string }> = {
  institution: {
    title: "Institutions",
    subtitle:
      "Inquiries from the Institutions page: training plans and custom needs",
  },
  partner: {
    title: "Partner With Us registrations",
    subtitle: "Registrations from the Partner With Us page",
  },
};

const EMPTY_MESSAGES: Record<InquiryKind, string> = {
  institution: "No institution inquiries yet.",
  partner: "No Partner With Us registrations yet.",
};

/** The URL params the list owns; each is read and written with the prefix. */
type ListParam = "plan" | "status" | "owner" | "from" | "to" | "q" | "page";

type InquiryListProps = {
  kind: InquiryKind;
  /**
   * Rendered inside another page (the Partners page's registrations tab):
   * no page wrapper, card or heading of its own, and the search box sits
   * with the other filters.
   */
  embedded?: boolean;
  /**
   * Prefix for every URL param the list owns, so it can share the URL with
   * another list on the same page ("r" gives rstatus, rowner, rpage, ...).
   */
  paramPrefix?: string;
};

/**
 * Inquiries of one kind: summary cards, filters, table and pagination. Every
 * filter and the page live in the URL, so they survive a reload.
 */
export default function InquiryList({
  kind,
  embedded = false,
  paramPrefix = "",
}: InquiryListProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const readParam = (name: ListParam) =>
    searchParams.get(`${paramPrefix}${name}`);

  const planParam = readParam("plan");
  const plan =
    kind === "institution" && isInquiryPlan(planParam) ? planParam : undefined;
  const statusParam = readParam("status");
  const status = isInquiryStatus(statusParam) ? statusParam : undefined;
  const owner = readParam("owner") || undefined;
  const from = parseDateParam(readParam("from"));
  const to = parseDateParam(readParam("to"));
  const q = readParam("q") ?? "";
  const page = parsePage(readParam("page"));

  /** Every filter change goes back to page 1 unless it is the page itself. */
  const updateParams = useCallback(
    (changes: Partial<Record<ListParam, string | null>>, resetPage = true) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [name, value] of Object.entries(changes)) {
            const key = `${paramPrefix}${name}`;
            if (value) next.set(key, value);
            else next.delete(key);
          }
          if (resetPage) next.delete(`${paramPrefix}page`);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams, paramPrefix],
  );

  const [searchInput, setSearchInput] = useState(q);
  const [debouncedSearch] = useDebouncedValue(searchInput, 300);

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed === q) return;
    updateParams({ q: trimmed || null });
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [debouncedSearch]);

  const filters: InquiryListFilters = {
    kind,
    plan,
    status,
    owner,
    from: from ? dayjs(from).format(DATE_PARAM_FORMAT) : undefined,
    to: to ? dayjs(to).format(DATE_PARAM_FORMAT) : undefined,
    q: q || undefined,
    page,
    pageSize: PAGE_SIZE,
  };

  const list = useInquiries(filters);
  const summary = useInquirySummary();
  const owners = useInquiryOwners();

  const firstError = list.error ?? summary.error ?? owners.error;
  useEffect(() => {
    if (firstError) mutationErrorHandler(firstError, navigate, "/admin/signin");
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [firstError]);

  if (list.isLoading) {
    return <Loading />;
  }

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const pageSize = list.data?.pageSize || PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasFilters = Boolean(plan || status || owner || from || to || q);
  const summaryData = summary.data;
  // The detail page's back link returns to exactly this list, filters included.
  const listState = { from: `${location.pathname}${location.search}` };

  // Per-kind numbers when the API sends them; otherwise the overall totals.
  const kindStatusCounts = summaryData?.byKindStatus?.[kind];
  const statusCount = (s: InquiryStatus): number | undefined =>
    kindStatusCounts ? (kindStatusCounts[s] ?? 0) : summaryData?.byStatus?.[s];
  const overdueCount =
    summaryData?.overdueByKind?.[kind] ?? summaryData?.overdueFollowUps;

  const ownerOptions = (owners.data?.data ?? []).map((o) => ({
    value: o.id,
    label: o.name,
  }));

  const searchInputField = (
    <Input
      id={`${paramPrefix}inquiry-search`}
      leftSection={<Search size={18} />}
      radius="md"
      placeholder="Search name, organisation, email, phone..."
      type="search"
      aria-label={embedded ? undefined : "Search inquiries"}
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      className={embedded ? "w-full" : "w-full sm:w-80"}
      classNames={embedded ? undefined : { input: "h-10" }}
    />
  );
  // Embedded, the search box sits in the filter grid and gets a label like
  // the filters beside it.
  const searchBox = embedded ? (
    <Input.Wrapper
      label="Search"
      labelProps={{ htmlFor: `${paramPrefix}inquiry-search` }}
    >
      {searchInputField}
    </Input.Wrapper>
  ) : (
    searchInputField
  );

  const body = (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {STATUS_CARDS.map((s) => (
          <SummaryCard
            key={s}
            label={INQUIRY_STATUS_LABELS[s]}
            value={statusCount(s)}
            loading={summary.isLoading}
            active={status === s}
            onClick={() => updateParams({ status: status === s ? null : s })}
          />
        ))}
        <SummaryCard
          label="Overdue follow-ups"
          value={overdueCount}
          loading={summary.isLoading}
          tone="danger"
        />
      </div>

      {kind === "institution" && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {INQUIRY_PLANS.map((p) => (
            <SummaryCard
              key={p}
              label={planTitle(p)}
              hint={planCategory(p)}
              value={summaryData?.byPlan?.[p]}
              loading={summary.isLoading}
              active={plan === p}
              onClick={() => updateParams({ plan: plan === p ? null : p })}
            />
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        {kind === "institution" && (
          <Select
            label="Plan"
            placeholder="All plans"
            clearable
            radius="md"
            value={plan ?? null}
            onChange={(value) => updateParams({ plan: value })}
            data={INQUIRY_PLANS.map((p) => ({
              value: p,
              label: planTitle(p),
            }))}
          />
        )}
        <Select
          label="Status"
          placeholder="All statuses"
          clearable
          radius="md"
          value={status ?? null}
          onChange={(value) => updateParams({ status: value })}
          data={INQUIRY_STATUSES.map((s) => ({
            value: s,
            label: INQUIRY_STATUS_LABELS[s],
          }))}
        />
        <Select
          label="Owner"
          placeholder={owners.isLoading ? "Loading owners..." : "Anyone"}
          clearable
          searchable
          radius="md"
          value={owner ?? null}
          onChange={(value) => updateParams({ owner: value })}
          data={ownerOptions}
          nothingFoundMessage="No admins found"
        />
        <DateInput
          label="Received from"
          placeholder="YYYY-MM-DD"
          valueFormat={DATE_PARAM_FORMAT}
          clearable
          radius="md"
          value={from}
          maxDate={to ?? undefined}
          onChange={(value) =>
            updateParams({
              from: value ? dayjs(value).format(DATE_PARAM_FORMAT) : null,
            })
          }
        />
        <DateInput
          label="Received to"
          placeholder="YYYY-MM-DD"
          valueFormat={DATE_PARAM_FORMAT}
          clearable
          radius="md"
          value={to}
          minDate={from ?? undefined}
          onChange={(value) =>
            updateParams({
              to: value ? dayjs(value).format(DATE_PARAM_FORMAT) : null,
            })
          }
        />
        {embedded && searchBox}
      </div>

      {hasFilters && (
        <div className="flex justify-end">
          <Button
            variant="subtle"
            size="xs"
            radius="md"
            onClick={() => {
              setSearchInput("");
              updateParams({
                plan: null,
                status: null,
                owner: null,
                from: null,
                to: null,
                q: null,
              });
            }}
          >
            Clear filters
          </Button>
        </div>
      )}

      {list.error ? (
        <Errorbox
          message={list.error.message}
          onRetry={() => void list.refetch()}
        />
      ) : (
        <>
          <div
            className={cn(
              "overflow-x-auto rounded-lg border border-gray-200 transition-opacity",
              list.isPlaceholderData && "opacity-60",
            )}
          >
            <Table
              emptyMessage={
                hasFilters
                  ? "No inquiries match these filters."
                  : EMPTY_MESSAGES[kind]
              }
              headers={[
                { render: "Received", className: "text-left pl-4" },
                { render: "Name / Organisation", className: "text-left" },
                {
                  render: kind === "institution" ? "Plan" : "Interest",
                  className: "text-left",
                },
                { render: "Email", className: "text-left" },
                { render: "Phone", className: "text-left" },
                { render: "Status", className: "text-left" },
                { render: "Owner", className: "text-left" },
                { render: "Follow-up", className: "text-left" },
                { render: "Actions", className: "text-center" },
              ]}
              classNames={{
                root: "bg-white",
                header: "bg-gray-50",
                body: "divide-y divide-gray-100",
                row: "hover:bg-gray-50 transition-colors",
              }}
              rows={rows.map((r) => {
                const href = inquiryDetailPath(r.id);
                const primary = r.name || r.organisationName || r.email;
                const secondary = r.name
                  ? r.organisationName
                  : r.organisationType;
                const overdue = isFollowUpOverdue(r);
                return {
                  id: r.id,
                  cells: [
                    {
                      render: (
                        <span className="text-gray-600 text-sm whitespace-nowrap">
                          {formatDate(r.createdAt)}
                        </span>
                      ),
                      className: "text-left pl-4",
                    },
                    {
                      render: (
                        <Link to={href} state={listState} className="block">
                          <span className="font-medium text-gray-900 hover:text-blue-600">
                            {primary}
                          </span>
                          {secondary && (
                            <span className="block text-xs text-gray-500">
                              {secondary}
                            </span>
                          )}
                        </Link>
                      ),
                      className: "text-left",
                    },
                    {
                      render: (
                        <span className="text-gray-700 text-sm">
                          {kind === "institution"
                            ? planTitle(r.plan)
                            : r.collaborationInterest || "-"}
                        </span>
                      ),
                      className: "text-left",
                    },
                    {
                      render: (
                        <span className="text-gray-700 text-sm">{r.email}</span>
                      ),
                      className: "text-left",
                    },
                    {
                      render: (
                        <span className="text-gray-700 text-sm whitespace-nowrap">
                          {phoneLabel(r)}
                        </span>
                      ),
                      className: "text-left",
                    },
                    {
                      render: (
                        <Badge
                          variant="light"
                          color={INQUIRY_STATUS_COLORS[r.status] ?? "gray"}
                        >
                          {INQUIRY_STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      ),
                      className: "text-left",
                    },
                    {
                      render: r.assignedAdminName ? (
                        <span className="text-gray-700 text-sm">
                          {r.assignedAdminName}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-sm italic">
                          Unassigned
                        </span>
                      ),
                      className: "text-left",
                    },
                    {
                      render: r.followUpAt ? (
                        <span
                          className={cn(
                            "text-sm whitespace-nowrap",
                            overdue
                              ? "text-red-600 font-medium"
                              : "text-gray-600",
                          )}
                          title={overdue ? "Follow-up overdue" : undefined}
                        >
                          {formatDate(r.followUpAt)}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-sm">-</span>
                      ),
                      className: "text-left",
                    },
                    {
                      render: (
                        <Button
                          component={Link}
                          to={href}
                          state={listState}
                          size="xs"
                          variant="light"
                          radius="md"
                        >
                          View Details
                        </Button>
                      ),
                      className: "text-center",
                    },
                  ],
                };
              })}
            />
          </div>

          {total > 0 && (
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
              <Text size="sm" c="dimmed">
                Showing {(page - 1) * pageSize + 1}-
                {Math.min(page * pageSize, total)} of {total}
              </Text>
              {totalPages > 1 && (
                <Pagination
                  total={totalPages}
                  value={Math.min(page, totalPages)}
                  onChange={(next) =>
                    updateParams(
                      { page: next > 1 ? String(next) : null },
                      false,
                    )
                  }
                  radius="md"
                />
              )}
            </div>
          )}
        </>
      )}
    </>
  );

  if (embedded) {
    return <div className="space-y-6">{body}</div>;
  }

  const heading = HEADINGS[kind];
  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6">
      <div className="bg-white rounded-xl shadow-sm p-3 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-1">
              {heading.title}
            </h1>
            <Text size="sm" c="dimmed" className="text-gray-500">
              {heading.subtitle}
            </Text>
          </div>
          {searchBox}
        </div>
        {body}
      </div>
    </div>
  );
}

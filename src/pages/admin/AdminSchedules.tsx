import { Badge, Button, Group, SegmentedControl, Text } from "@mantine/core";
import dayjs from "dayjs";
import { CalendarClock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Errorbox from "../../components/Errorbox";
import Loading from "../../components/Loading";
import Table from "../../components/Table";
import { useInquirySchedule } from "../../lib/inquiryApi";
import { cn, formatDate, mutationErrorHandler } from "../../lib/utils";
import { inquiryPlanTitle as planTitle } from "../../lib/inquiryPlans";
import {
  INQUIRY_STATUS_COLORS,
  INQUIRY_STATUS_LABELS,
  Inquiry,
  InquiryPlan,
} from "../../types/inquiry";

/**
 * Every booked meeting and follow-up in one place.
 *
 * Reads the inquiry schedule: inquiries whose preferred meeting date or
 * follow-up date falls inside a window around today. "Meetings" are the slots
 * institutions asked for; "Follow-ups" are the dates admins set themselves.
 */

/** Window fetched from the API: the last 90 days and the next 180. */
const PAST_DAYS = 90;
const FUTURE_DAYS = 180;

type Mode = "meetings" | "follow-ups";
type Range = "upcoming" | "past" | "all";

type ScheduleRow = {
  id: string;
  inquiryId: string;
  kind: Inquiry["kind"];
  who: string;
  contact: string;
  detail: string;
  date: string;
  time: string;
  status: Inquiry["status"];
  owner: string | null;
  overdue: boolean;
  /** Epoch ms, or null when the slot could not be parsed. */
  sortKey: number | null;
};

/**
 * Preferred slots are a date ("2026-11-29") plus a free-text time
 * ("10:30 AM"), so parsing is best effort. Anything unparseable keeps its raw
 * strings for display and sorts last rather than being dropped.
 */
function toEpoch(date: string | null, time: string | null): number | null {
  if (!date) return null;
  const day = dayjs(date);
  if (!day.isValid()) return null;
  const match = time?.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return day.startOf("day").valueOf();
  let hours = Number(match[1]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  return day.startOf("day").hour(hours).minute(Number(match[2])).valueOf();
}

function isOpen(status: Inquiry["status"]): boolean {
  return status !== "completed" && status !== "closed";
}

export default function AdminSchedules() {
  const navigate = useNavigate();
  const [period] = useState(() => ({
    from: dayjs().subtract(PAST_DAYS, "day").format("YYYY-MM-DD"),
    to: dayjs().add(FUTURE_DAYS, "day").format("YYYY-MM-DD"),
  }));
  const schedule = useInquirySchedule(period);
  const [mode, setMode] = useState<Mode>("meetings");
  const [range, setRange] = useState<Range>("upcoming");

  useEffect(() => {
    if (schedule.error)
      mutationErrorHandler(schedule.error, navigate, "/admin/signin");
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [schedule.error]);

  const rows = useMemo<ScheduleRow[]>(() => {
    const out: ScheduleRow[] = [];
    const startOfToday = dayjs().startOf("day").valueOf();

    for (const inquiry of schedule.data?.data ?? []) {
      const base = {
        inquiryId: inquiry.id,
        kind: inquiry.kind,
        who: inquiry.organisationName || inquiry.name || inquiry.email,
        contact:
          inquiry.name && inquiry.organisationName
            ? `${inquiry.name} - ${inquiry.email || inquiry.phone}`
            : inquiry.email || inquiry.phone,
        detail:
          (inquiry.kind === "institution"
            ? planTitle(inquiry.plan)
            : inquiry.collaborationInterest) || "-",
        status: inquiry.status,
        owner: inquiry.assignedAdminName,
      };

      if (mode === "meetings") {
        if (!inquiry.preferredDate) continue;
        out.push({
          ...base,
          id: `meeting-${inquiry.id}`,
          date: formatDate(inquiry.preferredDate),
          time: inquiry.preferredTime || "-",
          overdue: false,
          sortKey: toEpoch(inquiry.preferredDate, inquiry.preferredTime),
        });
      } else {
        if (!inquiry.followUpAt) continue;
        const when = dayjs(inquiry.followUpAt);
        const sortKey = when.isValid() ? when.valueOf() : null;
        out.push({
          ...base,
          id: `follow-up-${inquiry.id}`,
          date: formatDate(inquiry.followUpAt),
          time: "",
          overdue:
            sortKey !== null &&
            sortKey < startOfToday &&
            isOpen(inquiry.status),
          sortKey,
        });
      }
    }

    const now = Date.now();
    const filtered = out.filter((r) => {
      if (range === "all" || r.sortKey === null) return true;
      // A follow-up is due for the whole of its day, and one that slipped by
      // while the inquiry is still open stays on the to-do list.
      if (mode === "follow-ups") {
        const upcoming = r.sortKey >= startOfToday || r.overdue;
        return range === "upcoming" ? upcoming : !upcoming;
      }
      return range === "upcoming" ? r.sortKey >= now : r.sortKey < now;
    });

    return filtered.sort((a, b) => {
      if (a.sortKey === null) return 1;
      if (b.sortKey === null) return -1;
      // Upcoming reads soonest-first; history reads most-recent-first.
      return range === "past" ? b.sortKey - a.sortKey : a.sortKey - b.sortKey;
    });
  }, [schedule.data, mode, range]);

  if (schedule.isLoading) return <Loading />;

  if (schedule.error)
    return (
      <Errorbox
        message={schedule.error.message}
        onRetry={() => void schedule.refetch()}
      />
    );

  const noun = mode === "meetings" ? "meeting" : "follow-up";

  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6">
      <div className="bg-white rounded-xl shadow-sm p-3 sm:p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-1 flex items-center gap-2">
              <CalendarClock
                className="h-7 w-7 text-[#0389FF]"
                aria-hidden="true"
              />
              Schedules
            </h1>
            <Text size="sm" c="dimmed" className="text-gray-500">
              {rows.length} {rows.length === 1 ? noun : `${noun}s`} between{" "}
              {formatDate(period.from)} and {formatDate(period.to)}
            </Text>
          </div>
          <Group>
            <SegmentedControl
              value={mode}
              onChange={(v) => setMode(v as Mode)}
              data={[
                { label: "Meetings", value: "meetings" },
                { label: "Follow-ups", value: "follow-ups" },
              ]}
            />
            <SegmentedControl
              value={range}
              onChange={(v) => setRange(v as Range)}
              data={[
                { label: "Upcoming", value: "upcoming" },
                { label: "Past", value: "past" },
                { label: "All", value: "all" },
              ]}
            />
          </Group>
        </div>

        <div className="overflow-x-auto">
          <Table
            emptyMessage={
              range === "upcoming"
                ? mode === "meetings"
                  ? "No meetings are scheduled yet."
                  : "No follow-ups are due."
                : `No ${noun}s in this range.`
            }
            headers={[
              { id: "when", render: "When" },
              { id: "kind", render: "Type" },
              { id: "who", render: "Who" },
              { id: "detail", render: "Plan / Interest" },
              { id: "owner", render: "Owner" },
              { id: "status", render: "Status" },
              { id: "actions", render: "" },
            ]}
            rows={rows.map((r) => {
              const href = `/admin/inquiries/${r.inquiryId}`;
              return {
                id: r.id,
                cells: [
                  {
                    render: (
                      <div>
                        <div
                          className={cn(
                            "font-medium",
                            r.overdue ? "text-red-600" : "text-gray-900",
                          )}
                        >
                          {r.date}
                        </div>
                        {r.overdue ? (
                          <div className="text-xs text-red-600">Overdue</div>
                        ) : r.time ? (
                          <div className="text-xs text-gray-500">{r.time}</div>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    render: (
                      <Badge
                        variant="light"
                        color={r.kind === "institution" ? "violet" : "blue"}
                      >
                        {r.kind === "institution" ? "Institution" : "Partner"}
                      </Badge>
                    ),
                  },
                  {
                    render: (
                      <Link to={href} className="block hover:text-blue-600">
                        <div className="text-gray-900">{r.who}</div>
                        <div className="text-xs text-gray-500">{r.contact}</div>
                      </Link>
                    ),
                  },
                  { render: r.detail },
                  {
                    render: r.owner ?? (
                      <span className="text-gray-400 italic">Unassigned</span>
                    ),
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
                  },
                  {
                    render: (
                      <Button
                        component={Link}
                        to={href}
                        size="xs"
                        variant="light"
                        radius="md"
                      >
                        View
                      </Button>
                    ),
                  },
                ],
              };
            })}
          />
        </div>
      </div>
    </div>
  );
}

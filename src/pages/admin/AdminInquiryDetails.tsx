import {
  Badge,
  Button,
  Paper,
  Select,
  Text,
  Textarea,
  Timeline,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import dayjs from "dayjs";
import {
  CalendarClock,
  ChevronLeft,
  Inbox,
  MessageSquare,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import Errorbox from "../../components/Errorbox";
import LabelAndValue from "../../components/LabelAndValue";
import Loading from "../../components/Loading";
import {
  useAddInquiryNote,
  useInquiry,
  useInquiryOwners,
  useUpdateInquiry,
} from "../../lib/inquiryApi";
import { INQUIRY_LIST_PATHS } from "../../lib/inquiryRoutes";
import { formatDate, mutationErrorHandler } from "../../lib/utils";
import { inquiryPlanCategory, inquiryPlanTitle } from "../../lib/inquiryPlans";
import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_COLORS,
  INQUIRY_STATUS_LABELS,
  Inquiry,
  InquiryActivity,
  InquiryKind,
  InquiryOwner,
  InquiryPlan,
  InquiryUpdateBody,
  isInquiryStatus,
} from "../../types/inquiry";

function planTitle(plan: InquiryPlan | null): string | null {
  const title = inquiryPlanTitle(plan);
  const category = inquiryPlanCategory(plan);
  return title && category ? `${title} (${category})` : title;
}

function phoneParts(inquiry: Pick<Inquiry, "phone" | "countryCode">): {
  label: string;
  href: string;
} {
  const phone = inquiry.phone.trim();
  const code =
    inquiry.countryCode && !phone.startsWith("+")
      ? inquiry.countryCode.startsWith("+")
        ? inquiry.countryCode
        : `+${inquiry.countryCode}`
      : "";
  const label = code ? `${code} ${phone}` : phone;
  return { label, href: `tel:${label.replace(/[^\d+]/g, "")}` };
}

function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

function statusLabel(value: string | null): string {
  if (!value) return "none";
  return isInquiryStatus(value) ? INQUIRY_STATUS_LABELS[value] : value;
}

function ownerLabel(value: string | null, owners: InquiryOwner[]): string {
  if (!value) return "nobody";
  return owners.find((o) => o.id === value)?.name ?? value;
}

function dateLabel(value: string | null): string {
  if (!value) return "none";
  return dayjs(value).isValid() ? formatDate(value) : value;
}

/** One line of plain English for an activity entry. */
function describeActivity(
  activity: InquiryActivity,
  owners: InquiryOwner[],
): string {
  const by = activity.adminName ? ` by ${activity.adminName}` : "";
  const { fromValue, toValue } = activity;
  switch (activity.action) {
    case "received":
      return "Inquiry received";
    case "status":
      return fromValue
        ? `Status changed from ${statusLabel(fromValue)} to ${statusLabel(toValue)}${by}`
        : `Status set to ${statusLabel(toValue)}${by}`;
    case "assigned":
      if (!toValue)
        return `Unassigned from ${ownerLabel(fromValue, owners)}${by}`;
      return fromValue
        ? `Owner changed from ${ownerLabel(fromValue, owners)} to ${ownerLabel(toValue, owners)}${by}`
        : `Assigned to ${ownerLabel(toValue, owners)}${by}`;
    case "follow_up":
      if (!toValue) return `Follow-up date cleared${by}`;
      return fromValue
        ? `Follow-up moved from ${dateLabel(fromValue)} to ${dateLabel(toValue)}${by}`
        : `Follow-up set for ${dateLabel(toValue)}${by}`;
    case "note":
      return `Note added${by}`;
    default:
      return `Updated${by}`;
  }
}

const ACTIVITY_ICONS: Record<InquiryActivity["action"], typeof Inbox> = {
  received: Inbox,
  status: RefreshCw,
  assigned: UserRound,
  follow_up: CalendarClock,
  note: MessageSquare,
};

type Field = {
  label: string;
  value: React.ReactNode;
  /** Shown for these kinds even when empty; otherwise only when filled. */
  kinds: InquiryKind[];
  wide?: boolean;
};

function sameInstant(a: string | null, b: string | null): boolean {
  if (!a || !b) return a === b;
  return dayjs(a).isSame(dayjs(b), "day");
}

export default function AdminInquiryDetails() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading, error, refetch } = useInquiry(id);
  const owners = useInquiryOwners();
  const update = useUpdateInquiry(id);
  const addNote = useAddInquiryNote(id);

  /** Only the fields the admin has touched; the rest show the saved value. */
  const [draft, setDraft] = useState<InquiryUpdateBody>({});
  const [note, setNote] = useState("");

  const firstError = error ?? owners.error;
  useEffect(() => {
    if (firstError) mutationErrorHandler(firstError, navigate, "/admin/signin");
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [firstError]);

  // Back to the exact list the admin came from (filters included) when the
  // list passed it; otherwise to the list for this inquiry's kind.
  const kind: InquiryKind = data?.data?.kind ?? "institution";
  const stateFrom = (location.state as { from?: unknown } | null)?.from;
  const backTo =
    typeof stateFrom === "string" ? stateFrom : INQUIRY_LIST_PATHS[kind];
  const backLabel = backTo.startsWith("/admin/partners")
    ? "Back to Partner With Us registrations"
    : backTo.startsWith("/admin/institutions")
      ? "Back to institutions"
      : "Back";

  const backLink = (
    <div className="flex items-center gap-4 mb-4">
      <Button
        component={Link}
        to={backTo}
        variant="subtle"
        leftSection={<ChevronLeft size={18} />}
        radius="md"
      >
        {backLabel}
      </Button>
    </div>
  );

  if (isLoading) {
    return <Loading />;
  }

  if (error || !data?.data) {
    return (
      <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6">
        {backLink}
        <Errorbox
          message={error?.message ?? "This inquiry could not be found."}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const inquiry = data.data;
  const ownerList = owners.data?.data ?? [];

  const currentStatus = draft.status ?? inquiry.status;
  const currentOwner =
    "assignedAdminId" in draft
      ? (draft.assignedAdminId ?? null)
      : inquiry.assignedAdminId;
  const currentFollowUp =
    "followUpAt" in draft ? (draft.followUpAt ?? null) : inquiry.followUpAt;

  const changes: InquiryUpdateBody = {};
  if (currentStatus !== inquiry.status) changes.status = currentStatus;
  if (currentOwner !== inquiry.assignedAdminId)
    changes.assignedAdminId = currentOwner;
  if (!sameInstant(currentFollowUp, inquiry.followUpAt))
    changes.followUpAt = currentFollowUp;
  const hasChanges = Object.keys(changes).length > 0;

  // The saved owner may not be in the owners list (e.g. a removed admin).
  const ownerOptions = ownerList.map((o) => ({ value: o.id, label: o.name }));
  if (
    inquiry.assignedAdminId &&
    !ownerList.some((o) => o.id === inquiry.assignedAdminId)
  ) {
    ownerOptions.push({
      value: inquiry.assignedAdminId,
      label: inquiry.assignedAdminName ?? inquiry.assignedAdminId,
    });
  }

  const handleSave = () => {
    if (!hasChanges) return;
    update.mutate(changes, {
      onSuccess: () => {
        toast.success("Inquiry updated");
        setDraft({});
      },
      onError: (err) => mutationErrorHandler(err, navigate, "/admin/signin"),
    });
  };

  const handleAddNote = () => {
    const trimmed = note.trim();
    if (!trimmed) return;
    addNote.mutate(
      { note: trimmed },
      {
        onSuccess: () => {
          toast.success("Note added");
          setNote("");
        },
        onError: (err) => mutationErrorHandler(err, navigate, "/admin/signin"),
      },
    );
  };

  const phone = phoneParts(inquiry);
  const place = [inquiry.address, inquiry.city, inquiry.state]
    .filter(Boolean)
    .join(", ");

  const fields: Field[] = [
    {
      label: "Plan",
      value: planTitle(inquiry.plan),
      kinds: ["institution"],
    },
    {
      label: "Contact name",
      value: inquiry.name,
      kinds: ["institution"],
    },
    {
      label: "Designation",
      value: inquiry.designation,
      kinds: ["institution"],
    },
    {
      label: "Department",
      value: inquiry.department,
      kinds: ["institution"],
    },
    {
      label:
        inquiry.kind === "institution" ? "Institution" : "Organisation name",
      value: inquiry.organisationName,
      kinds: ["institution", "partner"],
    },
    {
      label: "Organisation type",
      value: inquiry.organisationType,
      kinds: ["partner"],
    },
    {
      label: "Email",
      value: (
        <a
          href={`mailto:${inquiry.email}`}
          className="text-blue-600 hover:underline break-all"
        >
          {inquiry.email}
        </a>
      ),
      kinds: ["institution", "partner"],
    },
    {
      label: "Phone",
      value: (
        <a href={phone.href} className="text-blue-600 hover:underline">
          {phone.label}
        </a>
      ),
      kinds: ["institution", "partner"],
    },
    {
      label: "Website",
      value: inquiry.website ? (
        <a
          href={websiteHref(inquiry.website)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline break-all"
        >
          {inquiry.website}
        </a>
      ) : null,
      kinds: ["partner"],
    },
    {
      label: "Collaboration interest",
      value: inquiry.collaborationInterest,
      kinds: ["partner"],
    },
    {
      label: "Activities",
      value: inquiry.activities,
      kinds: ["partner"],
    },
    {
      label: "Address",
      value: inquiry.address,
      kinds: ["institution"],
    },
    {
      label: "City",
      value: inquiry.city,
      kinds: ["institution", "partner"],
    },
    {
      label: "State",
      value: inquiry.state,
      kinds: ["institution"],
    },
    {
      label: "Preferred meeting date",
      value: inquiry.preferredDate ? formatDate(inquiry.preferredDate) : null,
      kinds: ["institution"],
    },
    {
      label: "Preferred meeting time",
      value: inquiry.preferredTime,
      kinds: ["institution"],
    },
    {
      label: inquiry.kind === "partner" ? "Details" : "Message",
      value: inquiry.message ? (
        <span className="whitespace-pre-wrap">{inquiry.message}</span>
      ) : null,
      kinds: ["institution", "partner"],
      wide: true,
    },
    {
      label: "Submitted from",
      value: inquiry.sourcePage,
      kinds: [],
    },
    {
      label: "Received on",
      value: formatDate(inquiry.createdAt),
      kinds: ["institution", "partner"],
    },
    {
      label: "Last updated",
      value: inquiry.updatedAt ? formatDate(inquiry.updatedAt) : null,
      kinds: [],
    },
  ];

  const visibleFields = fields.filter(
    (f) =>
      f.kinds.includes(inquiry.kind) ||
      (f.value !== null && f.value !== undefined && f.value !== ""),
  );

  const activity = [...(inquiry.activity ?? [])].sort(
    (a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
  );

  const title =
    inquiry.kind === "institution"
      ? inquiry.organisationName || inquiry.name || "Institution inquiry"
      : inquiry.organisationName ||
        inquiry.name ||
        "Partner With Us registration";

  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6">
      {backLink}

      <div className="bg-white rounded-xl shadow-sm p-3 sm:p-6 md:p-8 space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-1">{title}</h1>
            <Text size="sm" c="dimmed" className="text-gray-500">
              {inquiry.kind === "institution"
                ? "Institution inquiry"
                : "Partner With Us registration"}
              {place ? ` - ${place}` : ""}
            </Text>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="light"
              size="lg"
              color={INQUIRY_STATUS_COLORS[inquiry.status] ?? "gray"}
            >
              {INQUIRY_STATUS_LABELS[inquiry.status] ?? inquiry.status}
            </Badge>
            {inquiry.kind === "partner" && inquiry.convertedPartnerId && (
              <Button
                component={Link}
                to={`/admin/partners/${inquiry.convertedPartnerId}`}
                variant="light"
                color="green"
                radius="md"
                size="xs"
              >
                Registered as partner
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Paper p="md" withBorder className="rounded-lg lg:col-span-2">
            <Text size="xs" c="dimmed" className="uppercase tracking-wide mb-4">
              Inquiry details
            </Text>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleFields.map((f) => (
                <div key={f.label} className={f.wide ? "md:col-span-2" : ""}>
                  <LabelAndValue label={f.label} value={f.value} />
                </div>
              ))}
            </div>
          </Paper>

          <Paper p="md" withBorder className="rounded-lg">
            <Text size="xs" c="dimmed" className="uppercase tracking-wide mb-4">
              Manage
            </Text>
            <div className="space-y-4">
              <Select
                label="Status"
                radius="md"
                allowDeselect={false}
                value={currentStatus}
                onChange={(value) => {
                  if (isInquiryStatus(value))
                    setDraft((d) => ({ ...d, status: value }));
                }}
                data={INQUIRY_STATUSES.map((s) => ({
                  value: s,
                  label: INQUIRY_STATUS_LABELS[s],
                }))}
              />
              <Select
                label="Owner"
                placeholder={
                  owners.isLoading ? "Loading admins..." : "Unassigned"
                }
                radius="md"
                clearable
                searchable
                value={currentOwner}
                onChange={(value) =>
                  setDraft((d) => ({ ...d, assignedAdminId: value ?? null }))
                }
                data={ownerOptions}
                nothingFoundMessage="No admins found"
              />
              <DateInput
                label="Follow-up date"
                placeholder="No follow-up set"
                radius="md"
                clearable
                valueFormat="DD MMM YYYY"
                value={currentFollowUp ? dayjs(currentFollowUp).toDate() : null}
                onChange={(value) =>
                  setDraft((d) => ({
                    ...d,
                    followUpAt: value
                      ? dayjs(value).startOf("day").toISOString()
                      : null,
                  }))
                }
              />
              <div className="flex gap-2">
                <Button
                  radius="md"
                  onClick={handleSave}
                  disabled={!hasChanges || update.isPending}
                  loading={update.isPending}
                >
                  Save
                </Button>
                {hasChanges && !update.isPending && (
                  <Button
                    radius="md"
                    variant="subtle"
                    color="gray"
                    onClick={() => setDraft({})}
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>
          </Paper>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Paper p="md" withBorder className="rounded-lg">
            <Text size="xs" c="dimmed" className="uppercase tracking-wide mb-4">
              Add a note
            </Text>
            <div className="space-y-3">
              <Textarea
                placeholder="What happened on the call, what was agreed, next steps..."
                radius="md"
                autosize
                minRows={4}
                maxRows={10}
                value={note}
                onChange={(e) => setNote(e.currentTarget.value)}
              />
              <Button
                radius="md"
                variant="light"
                onClick={handleAddNote}
                disabled={!note.trim() || addNote.isPending}
                loading={addNote.isPending}
              >
                Add note
              </Button>
            </div>
          </Paper>

          <Paper p="md" withBorder className="rounded-lg lg:col-span-2">
            <Text size="xs" c="dimmed" className="uppercase tracking-wide mb-4">
              Activity
            </Text>
            {activity.length === 0 ? (
              <Text size="sm" className="italic text-gray-400">
                No activity yet.
              </Text>
            ) : (
              <Timeline bulletSize={24} lineWidth={2} active={0}>
                {activity.map((entry) => {
                  const Icon = ACTIVITY_ICONS[entry.action] ?? RefreshCw;
                  return (
                    <Timeline.Item
                      key={entry.id}
                      bullet={<Icon size={12} />}
                      title={
                        <Text size="sm" fw={500} className="text-gray-900">
                          {describeActivity(entry, ownerList)}
                        </Text>
                      }
                    >
                      {entry.note && (
                        <Text
                          size="sm"
                          className="text-gray-700 whitespace-pre-wrap mt-1"
                        >
                          {entry.note}
                        </Text>
                      )}
                      <Text size="xs" c="dimmed" className="mt-1">
                        {dayjs(entry.createdAt).format(
                          "ddd, DD MMM YYYY, h:mm A",
                        )}
                      </Text>
                    </Timeline.Item>
                  );
                })}
              </Timeline>
            )}
          </Paper>
        </div>
      </div>
    </div>
  );
}

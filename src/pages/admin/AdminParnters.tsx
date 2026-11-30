import { Badge, Button, Input, Select, Tabs, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import ApprovalBadge from "../../components/ApprovalBadge";
import InquiryList from "../../components/admin/InquiryList";
import Errorbox from "../../components/Errorbox";
import Loading from "../../components/Loading";
import Table from "../../components/Table";
import { api } from "../../lib/api";
import {
  APPROVAL_STATUSES,
  APPROVAL_STATUS_LABELS,
  ApprovalStatus,
  getApprovalStatus,
  isApprovalStatus,
} from "../../lib/approvalStatus";
import { PARTNER_REGISTRATIONS_PARAM_PREFIX } from "../../lib/inquiryRoutes";
import { GenericError, GenericResponse } from "../../lib/types";
import { mutationErrorHandler } from "../../lib/utils";
import { Search } from "lucide-react";

export type AdminPartners = {
  id: string;
  firstName: string;
  lastName?: string | null;
  email: string;
  mobile: string;
  trainingTopic?: string | null;
  trainingDays?: string | null;
  institutionName: string | null;
  addressId: number;
  approvedBy: string | null;
  /** Absent on older backends; read it through getApprovalStatus. */
  approvalStatus?: ApprovalStatus | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
};

export type AdminPartnersType = AdminPartners & {
  trainings:
    | {
        id: string;
      }[]
    | null;
};

function useAdminPartners() {
  return useQuery<
    GenericResponse<AdminPartnersType[]>,
    AxiosError<GenericError>
  >({
    queryKey: ["admin", "partners"],
    queryFn: async () => (await api("adminAuth").get("/admin/partners")).data,
    staleTime: 1000 * 60 * 5,
  });
}

const STATUS_FILTER_OPTIONS = APPROVAL_STATUSES.map((s) => ({
  value: s,
  label: APPROVAL_STATUS_LABELS[s],
}));

const PARTNER_TABS = ["registered", "registrations"] as const;
type PartnerTab = (typeof PARTNER_TABS)[number];

function isPartnerTab(value: unknown): value is PartnerTab {
  return (
    typeof value === "string" &&
    (PARTNER_TABS as readonly string[]).includes(value)
  );
}

/**
 * Two lists on one page: registered partners (the default tab, so
 * /admin/partners?status=pending keeps working) and the Partner With Us
 * registrations (?tab=registrations), whose own filters are prefixed with
 * "r" so they never clash with this list's `status`.
 */
export default function AdminPartners() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: PartnerTab = isPartnerTab(tabParam) ? tabParam : "registered";

  const setTab = (value: string | null) => {
    if (!isPartnerTab(value) || value === tab) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === "registered") next.delete("tab");
        else next.set("tab", value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6">
      <div className="bg-white rounded-xl shadow-sm p-3 sm:p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-1">Partners</h1>
          <Text size="sm" c="dimmed" className="text-gray-500">
            {tab === "registered"
              ? "Manage partner instructors and institutions"
              : "Registrations from the Partner With Us page"}
          </Text>
        </div>

        <Tabs value={tab} onChange={setTab}>
          <Tabs.List>
            <Tabs.Tab value="registered">Registered partners</Tabs.Tab>
            <Tabs.Tab value="registrations">
              Partner With Us registrations
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>

        {tab === "registered" ? (
          <RegisteredPartners />
        ) : (
          <InquiryList
            kind="partner"
            embedded
            paramPrefix={PARTNER_REGISTRATIONS_PARAM_PREFIX}
          />
        )}
      </div>
    </div>
  );
}

function RegisteredPartners() {
  const { data, isLoading, error } = useAdminPartners();
  const [search, setSearch] = useState<string | undefined>();
  const navigate = useNavigate();
  // The status filter lives in the URL so the dashboard can link to
  // /admin/partners?status=pending.
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get("status");
  const statusFilter: ApprovalStatus | null = isApprovalStatus(statusParam)
    ? statusParam
    : null;

  const setStatusFilter = (value: string | null) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set("status", value);
        else next.delete("status");
        return next;
      },
      { replace: true },
    );
  };

  const filteredPartners = useMemo(() => {
    if (!data) return [];
    return data.data.filter(
      (partner) =>
        (!statusFilter || getApprovalStatus(partner) === statusFilter) &&
        (partner.firstName
          .toLowerCase()
          .includes(search?.toLowerCase() || "") ||
          (partner.lastName &&
            partner.lastName
              .toLowerCase()
              .includes(search?.toLowerCase() || "")) ||
          partner.email.toLowerCase().includes(search?.toLowerCase() || "") ||
          partner.mobile.includes(search || "") ||
          (partner.institutionName &&
            partner.institutionName
              .toLowerCase()
              .includes(search?.toLowerCase() || ""))),
    );
  }, [data, search, statusFilter]);

  useEffect(() => {
    if (error) mutationErrorHandler(error, navigate, "/admin/signin");
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [error]);

  if (isLoading) {
    return <Loading />;
  }

  if (error) {
    return <Errorbox message={error.message} />;
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-end items-start sm:items-center gap-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <Select
            aria-label="Filter by status"
            placeholder="All statuses"
            data={STATUS_FILTER_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
            clearable
            radius="md"
            className="w-full sm:w-44"
            classNames={{
              input: "h-10",
            }}
          />
          <Input
            leftSection={<Search size={18} />}
            placeholder="Search partners..."
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            radius="md"
            className="w-full sm:w-80"
            classNames={{
              input: "h-10",
            }}
          />
        </div>
      </div>
      {!data ? (
        <Errorbox message="Cannot get data due to some unknown error" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <Table
            headers={[
              { render: "S.No", className: "w-[6%] text-left pl-4" },
              { render: "Name", className: "text-left" },
              { render: "Email", className: "text-left" },
              { render: "Mobile", className: "text-left" },
              { render: "Institution", className: "text-left" },
              { render: "Status", className: "text-center" },
              { render: "Actions", className: "w-[12%] text-center" },
            ]}
            classNames={{
              root: "bg-white",
              header: "bg-gray-50",
              body: "divide-y divide-gray-100",
              row: "hover:bg-gray-50 transition-colors",
            }}
            emptyMessage={
              data.data.length === 0
                ? "No partners yet"
                : "No partners match these filters"
            }
            rows={filteredPartners.map((r, i) => ({
              id: r.id,
              cells: [
                {
                  render: (
                    <span className="text-gray-600 font-medium">{i + 1}</span>
                  ),
                  className: "text-left pl-4",
                },
                {
                  render: (
                    <span className="font-medium text-gray-900">
                      {r.firstName + " " + (r.lastName ?? "")}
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
                    <span className="text-gray-700 text-sm">{r.mobile}</span>
                  ),
                  className: "text-left",
                },
                {
                  render: r.institutionName ? (
                    <span className="text-gray-700 text-sm">
                      {r.institutionName}
                    </span>
                  ) : (
                    <Badge variant="light" color="blue" size="sm">
                      Individual
                    </Badge>
                  ),
                  className: "text-left",
                },
                {
                  render: <ApprovalBadge record={r} />,
                  className: "text-center",
                },
                {
                  render: (
                    <Link to={`/admin/partners/${r.id}`}>
                      <Button size="xs" variant="light" radius="md">
                        View
                      </Button>
                    </Link>
                  ),
                  className: "text-center",
                },
              ],
            }))}
          />
        </div>
      )}
    </div>
  );
}

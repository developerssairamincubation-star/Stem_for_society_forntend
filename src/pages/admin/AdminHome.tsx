import { Paper, Skeleton, Text } from "@mantine/core";
import { cn } from "../../lib/utils";
import { useQuery } from "@tanstack/react-query";
import { AxiosError } from "axios";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Inbox,
  Users,
} from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import {
  countByApprovalStatus,
  getApprovalStatus,
} from "../../lib/approvalStatus";
import { useInquirySummary } from "../../lib/inquiryApi";
import { GenericError, GenericResponse } from "../../lib/types";
import { AdminStudentsType } from "./AdminStudents";
import { AdminPartnersType } from "./AdminParnters";
import { AdminBlogType } from "./AdminBlogs";
import { PartnerTrainingResponse } from "../partner/PartnerTrainings";
import {
  InstitutionInquiryMetrics,
  PartnerRegistrationMetrics,
} from "../../components/admin/dashboard/InquiryMetrics";
import {
  ApprovalMetricsCard,
  ProgrammeMetricsCard,
} from "../../components/admin/dashboard/CourseMetrics";
import {
  DASHBOARD_LINKS,
  programmeMetrics,
} from "../../components/admin/dashboard/metrics";

// Hooks for fetching data
function useAdminStudentsCount() {
  return useQuery<
    GenericResponse<AdminStudentsType[]>,
    AxiosError<GenericError>
  >({
    queryKey: ["admin", "students"],
    queryFn: async () => (await api("adminAuth").get("/admin/students")).data,
    staleTime: 1000 * 60 * 5,
  });
}

function useAdminTrainingsCount() {
  return useQuery<
    GenericResponse<PartnerTrainingResponse[]>,
    AxiosError<GenericError>
  >({
    queryKey: ["admin", "trainings"],
    queryFn: async () => (await api("adminAuth").get("/admin/trainings")).data,
    staleTime: 1000 * 60 * 5,
  });
}

function useAdminPartnersCount() {
  return useQuery<
    GenericResponse<AdminPartnersType[]>,
    AxiosError<GenericError>
  >({
    queryKey: ["admin", "partners"],
    queryFn: async () => (await api("adminAuth").get("/admin/partners")).data,
    staleTime: 1000 * 60 * 5,
  });
}

function useAdminBlogsCount() {
  return useQuery<GenericResponse<AdminBlogType[]>, AxiosError<GenericError>>({
    queryKey: ["admin", "blogs"],
    queryFn: async () => (await api("adminAuth").get("/blogs")).data,
    staleTime: 1000 * 60 * 5,
  });
}

type DashboardStat = {
  label: string;
  value: string;
  icon: typeof BookOpen;
  color: "blue" | "green" | "purple" | "orange" | "pink" | "teal";
  /** "#" renders the card without a link (used when it carries its own links). */
  link: string;
  loading: boolean;
  links?: { label: string; to: string }[];
};

export default function AdminHome() {
  const { data: studentsData, isLoading: studentsLoading } =
    useAdminStudentsCount();
  const {
    data: trainingsData,
    isLoading: trainingsLoading,
    isError: trainingsError,
    refetch: refetchTrainings,
  } = useAdminTrainingsCount();
  const {
    data: partnersData,
    isLoading: partnersLoading,
    isError: partnersError,
    refetch: refetchPartners,
  } = useAdminPartnersCount();
  const { data: blogsData, isLoading: blogsLoading } = useAdminBlogsCount();
  const {
    data: inquirySummary,
    isLoading: inquiriesLoading,
    isError: inquiriesError,
    refetch: refetchInquiries,
  } = useInquirySummary();

  // Calculate counts
  const studentsCount = studentsData?.data?.length || 0;
  const partnersCount = partnersData?.data?.length || 0;
  const blogsCount = blogsData?.data?.length || 0;
  // The card links to the institution inquiries page, so it counts those when
  // the API splits by kind; an older API only has the combined figure.
  const newInquiriesCount =
    inquirySummary?.byKindStatus?.institution?.new ??
    inquirySummary?.byStatus?.new ??
    0;

  // Approval state goes through getApprovalStatus so a rejected course is
  // neither "active" nor "pending", and older backends without the field
  // still count correctly.
  const activeTrainingsCount = useMemo(
    () =>
      (trainingsData?.data ?? []).filter(
        (t) => getApprovalStatus(t) === "approved",
      ).length,
    [trainingsData],
  );
  const pendingCoursesCount = useMemo(
    () =>
      (trainingsData?.data ?? []).filter(
        (t) => getApprovalStatus(t) === "pending",
      ).length,
    [trainingsData],
  );
  const pendingPartnersCount = useMemo(
    () =>
      (partnersData?.data ?? []).filter(
        (p) => getApprovalStatus(p) === "pending",
      ).length,
    [partnersData],
  );

  // Metrics area
  const programmeSummary = useMemo(
    () => programmeMetrics(trainingsData?.data, new Date()),
    [trainingsData],
  );
  const partnerApprovals = useMemo(
    () => countByApprovalStatus(partnersData?.data),
    [partnersData],
  );
  const courseApprovals = useMemo(
    () => countByApprovalStatus(trainingsData?.data),
    [trainingsData],
  );

  const stats: DashboardStat[] = [
    {
      label: "Total Students",
      value: studentsCount.toLocaleString(),
      icon: GraduationCap,
      color: "blue",
      link: "/admin/students",
      loading: studentsLoading,
    },
    {
      label: "Active Trainings",
      value: activeTrainingsCount.toLocaleString(),
      icon: BookOpen,
      color: "green",
      link: "/admin/trainings",
      loading: trainingsLoading,
    },
    {
      label: "Partners",
      value: partnersCount.toLocaleString(),
      icon: Users,
      color: "purple",
      link: "/admin/partners",
      loading: partnersLoading,
    },
    {
      label: "New inquiries",
      value: newInquiriesCount.toLocaleString(),
      icon: Inbox,
      color: "orange",
      link: DASHBOARD_LINKS.institutions,
      loading: inquiriesLoading,
    },
    {
      label: "Pending approvals",
      value: (pendingPartnersCount + pendingCoursesCount).toLocaleString(),
      icon: ClipboardCheck,
      color: "teal",
      link: "#",
      loading: partnersLoading || trainingsLoading,
      links: [
        {
          label: `${pendingPartnersCount.toLocaleString()} ${pendingPartnersCount === 1 ? "partner" : "partners"}`,
          to: "/admin/partners?status=pending",
        },
        {
          label: `${pendingCoursesCount.toLocaleString()} ${pendingCoursesCount === 1 ? "course" : "courses"}`,
          to: "/admin/trainings?status=pending",
        },
      ],
    },
    {
      label: "Blog Posts",
      value: blogsCount.toLocaleString(),
      icon: FileText,
      color: "pink",
      link: "/admin/blogs",
      loading: blogsLoading,
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl shadow-lg p-8 text-white">
        <Text size="xl" fw={600} className="mb-2">
          Welcome to Admin Dashboard
        </Text>
        <Text size="sm" className="opacity-90">
          Manage your platform, review applications, and monitor activity from
          here.
        </Text>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          const colorClasses = {
            blue: "bg-blue-50 text-blue-600",
            green: "bg-green-50 text-green-600",
            purple: "bg-purple-50 text-purple-600",
            orange: "bg-orange-50 text-orange-600",
            pink: "bg-pink-50 text-pink-600",
            teal: "bg-teal-50 text-teal-600",
          };

          const content = (
            <Paper
              p="lg"
              withBorder
              className={cn(
                "rounded-xl transition-all duration-200",
                stat.link !== "#"
                  ? "hover:shadow-lg cursor-pointer hover:scale-[1.02]"
                  : "cursor-default",
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <Text
                    size="xs"
                    c="dimmed"
                    className="uppercase tracking-wide mb-1"
                  >
                    {stat.label}
                  </Text>
                  {stat.loading ? (
                    <Skeleton height={32} width={80} />
                  ) : (
                    <Text size="2xl" fw={700} className="text-gray-900">
                      {stat.value}
                    </Text>
                  )}
                  {stat.links && !stat.loading && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
                      {stat.links.map((l) => (
                        <Link
                          key={l.to}
                          to={l.to}
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                <div
                  className={`p-3 rounded-lg flex-shrink-0 ${colorClasses[stat.color]}`}
                >
                  <Icon size={24} />
                </div>
              </div>
            </Paper>
          );

          return stat.link !== "#" ? (
            <Link key={stat.label} to={stat.link}>
              {content}
            </Link>
          ) : (
            <div key={stat.label}>{content}</div>
          );
        })}
      </div>

      {/* Metrics */}
      <section className="space-y-4" aria-labelledby="admin-metrics-heading">
        <Text
          id="admin-metrics-heading"
          size="lg"
          fw={600}
          className="text-gray-900"
        >
          Metrics
        </Text>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <InstitutionInquiryMetrics
            summary={inquirySummary}
            loading={inquiriesLoading}
            error={inquiriesError}
            onRetry={() => void refetchInquiries()}
          />
          <PartnerRegistrationMetrics
            summary={inquirySummary}
            loading={inquiriesLoading}
            error={inquiriesError}
            onRetry={() => void refetchInquiries()}
          />
          <ProgrammeMetricsCard
            summary={programmeSummary}
            loading={trainingsLoading}
            error={trainingsError && !trainingsData}
            onRetry={() => void refetchTrainings()}
          />
          <ApprovalMetricsCard
            partners={{
              counts: partnerApprovals,
              loading: partnersLoading,
              error: partnersError && !partnersData,
              onRetry: () => void refetchPartners(),
            }}
            courses={{
              counts: courseApprovals,
              loading: trainingsLoading,
              error: trainingsError && !trainingsData,
              onRetry: () => void refetchTrainings(),
            }}
          />
        </div>
      </section>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Paper p="lg" withBorder className="rounded-xl">
          <Text size="lg" fw={600} className="mb-4 text-gray-900">
            Quick Actions
          </Text>
          <div className="space-y-3">
            <Link
              to="/admin/applications"
              className="block p-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Text size="sm" fw={500} className="text-gray-900">
                Review Pending Applications
              </Text>
              <Text size="xs" c="dimmed" className="text-gray-500">
                Check and approve new applications
              </Text>
            </Link>
            <Link
              to="/admin/trainings"
              className="block p-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Text size="sm" fw={500} className="text-gray-900">
                Manage Trainings
              </Text>
              <Text size="xs" c="dimmed" className="text-gray-500">
                View and approve training courses
              </Text>
            </Link>
            <Link
              to="/admin/blogs"
              className="block p-3 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Text size="sm" fw={500} className="text-gray-900">
                Review Blog Posts
              </Text>
              <Text size="xs" c="dimmed" className="text-gray-500">
                Approve or reject blog submissions
              </Text>
            </Link>
          </div>
        </Paper>

        <Paper p="lg" withBorder className="rounded-xl">
          <Text size="lg" fw={600} className="mb-4 text-gray-900">
            Recent Activity
          </Text>
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <div className="h-2 w-2 rounded-full bg-blue-500" />
              <div className="flex-1">
                <Text size="sm" className="text-gray-900">
                  No recent activity
                </Text>
                <Text size="xs" c="dimmed" className="text-gray-500">
                  Activity will appear here
                </Text>
              </div>
            </div>
          </div>
        </Paper>
      </div>
    </div>
  );
}

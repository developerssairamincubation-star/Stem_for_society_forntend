import { Paper, Skeleton, Text } from "@mantine/core";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Hourglass,
  LucideIcon,
  Users,
  XCircle,
} from "lucide-react";
import PartnerErrorHandler from "../../components/PartnerErrorHandler";
import PayoutStatusBanner from "../../components/PayoutStatusBanner";
import { countByApprovalStatus } from "../../lib/approvalStatus";
import { usePartner, usePartnerHomeData } from "../../lib/hooks";
import { cn } from "../../lib/utils";
import { usePartnerTrainings } from "../../lib/partnerTrainings";

type StatCard = {
  label: string;
  value: number;
  icon: LucideIcon;
  color: keyof typeof colorClasses;
  description: string;
};

const colorClasses = {
  blue: "bg-blue-50 text-blue-600",
  purple: "bg-purple-50 text-purple-600",
  green: "bg-green-50 text-green-600",
  orange: "bg-orange-50 text-orange-600",
  yellow: "bg-yellow-50 text-yellow-600",
  red: "bg-red-50 text-red-600",
};

function StatCards({ stats }: { stats: StatCard[] }) {
  return (
    <>
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Paper
            key={stat.label}
            p="lg"
            withBorder
            className={cn(
              "rounded-xl transition-all duration-300 hover:shadow-lg hover:scale-[1.02] cursor-default",
              "animate-in slide-in-from-bottom-4 duration-500"
            )}
            style={{ animationDelay: `${150 + index * 100}ms` }}
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2 flex-1">
                <Text size="sm" c="dimmed" className="uppercase tracking-wide font-medium">
                  {stat.label}
                </Text>
                <Text size="32px" fw={700} className="text-gray-900 leading-none">
                  {stat.value.toLocaleString()}
                </Text>
                <Text size="xs" c="dimmed">
                  {stat.description}
                </Text>
              </div>
              <div
                className={cn(
                  "p-4 rounded-xl transition-transform duration-300 hover:scale-110",
                  colorClasses[stat.color]
                )}
              >
                <Icon size={28} strokeWidth={2} />
              </div>
            </div>
          </Paper>
        );
      })}
    </>
  );
}

export default function PartnerHome() {
  const { user } = usePartner();
  const { data, isLoading, error } = usePartnerHomeData();
  const isApproved = Boolean(user?.user.isApproved);
  const { data: trainings, isLoading: trainingsLoading } = usePartnerTrainings({
    enabled: isApproved,
  });

  if (error) return <PartnerErrorHandler error={error} />;

  const stats: StatCard[] = [
    {
      label: "Total Students",
      value: data?.studentsCount || 0,
      icon: Users,
      color: "blue",
      description: "Enrolled students",
    },
    {
      // Counts every course this partner created, pending and rejected included
      // (partnerMisc getHomeStatistics), so "Active" overstated it.
      label: "Total Courses",
      value: data?.trainingsCount || 0,
      icon: BookOpen,
      color: "purple",
      description: "All courses you have created",
    },
  ];

  const approvalCounts = countByApprovalStatus(trainings?.data);
  const approvalStats: StatCard[] = [
    {
      label: "Pending Courses",
      value: approvalCounts.pending,
      icon: Hourglass,
      color: "yellow",
      description: "Awaiting admin approval",
    },
    {
      label: "Approved Courses",
      value: approvalCounts.approved,
      icon: CheckCircle2,
      color: "green",
      description: "Live on the website",
    },
    {
      label: "Rejected Courses",
      value: approvalCounts.rejected,
      icon: XCircle,
      color: "red",
      description: "Need changes before resubmitting",
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto p-3 sm:p-6 space-y-6 animate-in fade-in duration-500">
      {!isApproved ? (
        <div className="min-h-[600px] flex flex-col items-center justify-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <Paper
            p="xl"
            withBorder
            className="rounded-xl max-w-2xl w-full bg-gradient-to-br from-yellow-50 to-amber-50 border-amber-200"
          >
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="relative animate-in zoom-in duration-500 delay-200">
                <img
                  src="/Waiting-rafiki.png"
                  className="w-80 h-80 object-contain"
                  alt="Waiting for approval"
                />
                <div className="absolute top-0 right-0 animate-pulse">
                  <Clock className="text-amber-500" size={32} />
                </div>
              </div>
              <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-500 delay-300">
                <Text size="xl" fw={600} className="text-amber-600">
                  Account Pending Approval
                </Text>
                <Text size="sm" className="text-amber-800 max-w-md">
                  Our team is reviewing your application. You'll receive a notification once your account is activated. Thank you for your patience!
                </Text>
              </div>
            </div>
          </Paper>
        </div>
      ) : (
        <>
          {/* Welcome Section */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl shadow-lg p-8 text-white animate-in slide-in-from-top-4 duration-500">
            <Text size="xl" fw={600} className="mb-2">
              Welcome back, {user?.user.firstName}!
            </Text>
            <Text size="sm" className="opacity-90">
              Here's an overview of your partner dashboard
            </Text>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in duration-500 delay-100">
            {isLoading ? (
              <>
                <Skeleton height={140} radius="xl" />
                <Skeleton height={140} radius="xl" />
              </>
            ) : (
              <StatCards stats={stats} />
            )}
          </div>

          {/* Course Approval Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-500 delay-200">
            {trainingsLoading ? (
              <>
                <Skeleton height={140} radius="xl" />
                <Skeleton height={140} radius="xl" />
                <Skeleton height={140} radius="xl" />
              </>
            ) : (
              <StatCards stats={approvalStats} />
            )}
          </div>

          {/* Payout Status */}
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-500 delay-300">
            {isLoading || !data ? (
              <Skeleton width="100%" height={100} radius="xl" />
            ) : (
              <PayoutStatusBanner status={data.payoutEligibility} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

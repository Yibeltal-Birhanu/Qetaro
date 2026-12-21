"use client";

import {
  Building2,
  Clock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface AdminReportsChartProps {
  overview: {
    totalBusinesses: number;
    pendingBusinesses: number;
    approvedBusinesses: number;
    rejectedBusinesses: number;
    suspendedBusinesses: number;
    totalAppointments: number;
    totalQueueTickets: number;
    businessesByCategory: { category: string; count: number }[];
    businessesByStatus: { status: string; count: number }[];
    appointmentsByStatus: { status: string; count: number }[];
    recentBusinesses: Array<{
      id: string;
      name: string;
      slug: string;
      category: string;
      phone: string;
      email: string | null;
      description: string | null;
      verificationStatus: string;
      verificationNote: string | null;
      createdAt: string;
      branchCount: number;
      serviceCount: number;
      providerCount: number;
    }>;
  };
  trends: Array<{ date: string; count: number }>;
  daysNum: number;
}

export function AdminReportsChart({
  overview,
  trends,
  daysNum,
}: AdminReportsChartProps) {
  return (
    <>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total businesses"
          value={overview.totalBusinesses}
          icon={<Building2 className="size-5" />}
        />
        <StatCard
          label="Pending review"
          value={overview.pendingBusinesses}
          icon={<Clock className="size-5" />}
        />
        <StatCard
          label="Approved"
          value={overview.approvedBusinesses}
          icon={<ShieldCheck className="size-5" />}
        />
        <StatCard
          label="Suspended"
          value={overview.suspendedBusinesses}
          icon={<Users className="size-5" />}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Appointments by status</h2>
              <span className="tabular text-xs text-ink-faint">
                {overview.totalAppointments} total
              </span>
            </div>
            <div className="h-64 text-brand">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={overview.appointmentsByStatus}
                  margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="status" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="currentColor" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Businesses by category</h2>
            </div>
            <div className="h-64 text-night">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={overview.businessesByCategory}
                  margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="category" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="currentColor" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-8">
        <Card className="p-6">
          <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
            <h2 className="text-lg font-semibold text-ink">
              Appointment trends (last {daysNum} days)
            </h2>
          </div>
          <div className="h-72 text-brand">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trends}
                margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="currentColor"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-ink-faint">{label}</p>
          <p className="mt-1 tabular text-2xl font-semibold text-ink">{value}</p>
        </div>
        <div className="flex size-8 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-ink-faint">
          {icon}
        </div>
      </div>
    </Card>
  );
}

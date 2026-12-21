"use client";

import { formatMoney } from "@/lib/datetime";
import { Card } from "@/components/ui/card";
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const COLORS = ["#0d5c4f", "#2b4c6f", "#8a5312", "#9a2f26", "#1f6b4a", "#6b5b95"];

interface BusinessReportsChartProps {
  report: {
    overview: {
      totalAppointments: number;
      completedAppointments: number;
      cancelledAppointments: number;
      noShowAppointments: number;
      totalRevenue: number;
      averageRating: number;
      providerCount: number;
      serviceCount: number;
    };
    trends: Array<{
      date: string;
      appointments: number;
      completed: number;
      revenue: number;
    }>;
    statusBreakdown: Array<{ status: string; count: number; revenue: number }>;
    providerPerformance: Array<{
      providerId: string;
      providerName: string;
      appointments: number;
      completed: number;
      revenue: number;
    }>;
    servicePerformance: Array<{
      serviceId: string;
      serviceName: string;
      appointments: number;
      completed: number;
      revenue: number;
    }>;
  };
  dateKey: string;
}

export function BusinessReportsChart({
  report,
}: BusinessReportsChartProps) {
  const { overview, trends, statusBreakdown, providerPerformance, servicePerformance } =
    report;

  return (
    <>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total appointments" value={overview.totalAppointments} />
        <StatCard label="Completed" value={overview.completedAppointments} tone="success" />
        <StatCard label="Cancelled" value={overview.cancelledAppointments} tone="danger" />
        <StatCard label="No show" value={overview.noShowAppointments} tone="warning" />
        <StatCard
          label="Revenue"
          value={overview.totalRevenue}
          tone="brand"
          isMoney
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Appointments over time</h2>
            </div>
            <div className="h-72">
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
                    dataKey="appointments"
                    stroke="#0d5c4f"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Status breakdown</h2>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdown}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    labelLine
                    label
                  >
                    {statusBreakdown.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {statusBreakdown.map((entry, index) => (
                <div key={entry.status} className="flex items-center gap-2 text-[13px]">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-ink-soft">{entry.status}</span>
                  <span className="ml-auto tabular text-ink">{entry.count}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Provider performance</h2>
            </div>
            <div className="space-y-3">
              {providerPerformance.map((provider) => (
                <div key={provider.providerId} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink">
                      {provider.providerName}
                    </p>
                    <p className="text-[11.5px] text-ink-faint">
                      {provider.appointments} appointments · {provider.completed} completed
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-[13px] font-semibold text-ink">
                      {formatMoney(provider.revenue)}
                    </p>
                  </div>
                </div>
              ))}
              {providerPerformance.length === 0 && (
                <p className="text-[13px] text-ink-faint text-center py-4">
                  No provider data available.
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Service performance</h2>
            </div>
            <div className="space-y-3">
              {servicePerformance.map((service) => (
                <div key={service.serviceId} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink">
                      {service.serviceName}
                    </p>
                    <p className="text-[11.5px] text-ink-faint">
                      {service.appointments} appointments · {service.completed} completed
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-[13px] font-semibold text-ink">
                      {formatMoney(service.revenue)}
                    </p>
                  </div>
                </div>
              ))}
              {servicePerformance.length === 0 && (
                <p className="text-[13px] text-ink-faint text-center py-4">
                  No service data available.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  tone,
  isMoney,
}: {
  label: string;
  value: number;
  tone?: "success" | "danger" | "warning" | "brand";
  isMoney?: boolean;
}) {
  const toneColor: Record<string, string> = {
    success: "text-success",
    danger: "text-danger",
    warning: "text-warning",
    brand: "text-brand",
  };

  const formatted = isMoney ? formatMoney(value) : String(value);

  return (
    <Card className="p-4">
      <p className="text-[12px] text-ink-faint">{label}</p>
      <p className={`mt-1 tabular text-xl font-semibold ${toneColor[tone ?? ""] ?? "text-ink"}`}>
        {formatted}
      </p>
    </Card>
  );
}

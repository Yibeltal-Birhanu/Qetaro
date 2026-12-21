"use client";

import { formatMoney } from "@/lib/datetime";
import { cn } from "@/lib/ui";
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

// Series colors cycle through semantic tokens. Tailwind emits these as static
// classes; CSS overrides the SVG fill attribute recharts would set.
const SERIES_FILL = [
  "fill-brand",
  "fill-night",
  "fill-warning",
  "fill-danger",
  "fill-success",
  "fill-info",
];
const SERIES_SWATCH = [
  "bg-brand",
  "bg-night",
  "bg-warning",
  "bg-danger",
  "bg-success",
  "bg-info",
];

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
        <div className="min-w-0 lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Appointments over time</h2>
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
                    dataKey="appointments"
                    stroke="currentColor"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Status breakdown</h2>
            </div>
            <div className="h-72 text-ink-soft">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdown}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    labelLine={{ stroke: "currentColor" }}
                    label={{ fill: "currentColor" }}
                  >
                    {statusBreakdown.map((_entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        className={SERIES_FILL[index % SERIES_FILL.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {statusBreakdown.map((entry, index) => (
                <div key={entry.status} className="flex items-center gap-2 text-ui">
                  <span
                    className={cn(
                      "size-2.5 shrink-0 rounded-full",
                      SERIES_SWATCH[index % SERIES_SWATCH.length],
                    )}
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
        <div className="min-w-0 lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Provider performance</h2>
            </div>
            <div className="space-y-3">
              {providerPerformance.map((provider) => (
                <div key={provider.providerId} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-ui font-medium text-ink">
                      {provider.providerName}
                    </p>
                    <p className="text-micro text-ink-faint">
                      {provider.appointments} appointments · {provider.completed} completed
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-ui font-semibold text-ink">
                      {formatMoney(provider.revenue)}
                    </p>
                  </div>
                </div>
              ))}
              {providerPerformance.length === 0 && (
                <p className="text-ui text-ink-faint text-center py-4">
                  No provider data available.
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <Card className="p-6">
            <div className="flex items-baseline justify-between border-b border-line pb-4 mb-6">
              <h2 className="text-lg font-semibold text-ink">Service performance</h2>
            </div>
            <div className="space-y-3">
              {servicePerformance.map((service) => (
                <div key={service.serviceId} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-ui font-medium text-ink">
                      {service.serviceName}
                    </p>
                    <p className="text-micro text-ink-faint">
                      {service.appointments} appointments · {service.completed} completed
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-ui font-semibold text-ink">
                      {formatMoney(service.revenue)}
                    </p>
                  </div>
                </div>
              ))}
              {servicePerformance.length === 0 && (
                <p className="text-ui text-ink-faint text-center py-4">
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
      <p className="text-xs text-ink-faint">{label}</p>
      <p className={`mt-1 tabular text-xl font-semibold ${toneColor[tone ?? ""] ?? "text-ink"}`}>
        {formatted}
      </p>
    </Card>
  );
}

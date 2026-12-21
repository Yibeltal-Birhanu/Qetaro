import "server-only";

import { db } from "@/lib/db";
import { startOfLocalDay, endOfLocalDay, addDaysToDateKey } from "@/lib/datetime";
import { getPrimaryBranch } from "@/modules/appointments/manage.service";

export interface BusinessReportOverview {
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  noShowAppointments: number;
  totalRevenue: number;
  averageRating: number;
  providerCount: number;
  serviceCount: number;
}

export interface AppointmentTrendPoint {
  date: string;
  appointments: number;
  completed: number;
  revenue: number;
}

export interface StatusBreakdown {
  status: string;
  count: number;
  revenue: number;
}

export interface ProviderPerformance {
  providerId: string;
  providerName: string;
  appointments: number;
  completed: number;
  revenue: number;
}

export interface ServicePerformance {
  serviceId: string;
  serviceName: string;
  appointments: number;
  completed: number;
  revenue: number;
}

export async function getBusinessReport(
  businessId: string,
  dateKey: string,
): Promise<{
  overview: BusinessReportOverview;
  trends: AppointmentTrendPoint[];
  statusBreakdown: StatusBreakdown[];
  providerPerformance: ProviderPerformance[];
  servicePerformance: ServicePerformance[];
}> {
  const branch = await getPrimaryBranch(businessId);
  const timezone = branch.timezone;

  const dayStart = startOfLocalDay(dateKey, timezone);
  const dayEnd = endOfLocalDay(dateKey, timezone);

  const [appointments, providers, services] = await Promise.all([
    db.appointment.findMany({
      where: {
        branchId: branch.id,
        startsAt: { gte: dayStart, lt: dayEnd },
      },
      include: {
        service: { select: { name: true, price: true, currency: true } },
        employee: { select: { displayName: true } },
      },
    }),
    db.employee.findMany({
      where: { branchId: branch.id, active: true },
      select: { id: true, displayName: true },
    }),
    db.service.findMany({
      where: { branchId: branch.id, active: true },
      select: { id: true, name: true, price: true },
    }),
  ]);

  const total = appointments.length;
  const completed = appointments.filter((a) => a.status === "COMPLETED").length;
  const cancelled = appointments.filter((a) => a.status === "CANCELLED").length;
  const noShow = appointments.filter((a) => a.status === "NO_SHOW").length;

  const totalRevenue = appointments
    .filter((a) => a.status === "COMPLETED")
    .reduce((sum, a) => sum + Number(a.service.price ?? 0), 0);

  // Status breakdown
  const statusMap = new Map<string, { count: number; revenue: number }>();
  for (const a of appointments) {
    const existing = statusMap.get(a.status) ?? { count: 0, revenue: 0 };
    existing.count += 1;
    if (a.status === "COMPLETED") {
      existing.revenue += Number(a.service.price ?? 0);
    }
    statusMap.set(a.status, existing);
  }
  const statusBreakdown: StatusBreakdown[] = Array.from(statusMap.entries()).map(
    ([status, data]) => ({ status, count: data.count, revenue: data.revenue }),
  );

  // Provider performance
  const providerMap = new Map<string, { name: string; appointments: number; completed: number; revenue: number }>();
  for (const a of appointments) {
    const existing = providerMap.get(a.employeeId) ?? {
      name: a.employee.displayName,
      appointments: 0,
      completed: 0,
      revenue: 0,
    };
    existing.appointments += 1;
    if (a.status === "COMPLETED") {
      existing.completed += 1;
      existing.revenue += Number(a.service.price ?? 0);
    }
    providerMap.set(a.employeeId, existing);
  }
  const providerPerformance: ProviderPerformance[] = Array.from(providerMap.entries()).map(
    ([providerId, data]) => ({
      providerId,
      providerName: data.name,
      appointments: data.appointments,
      completed: data.completed,
      revenue: data.revenue,
    }),
  );

  // Service performance
  const serviceMap = new Map<string, { name: string; appointments: number; completed: number; revenue: number }>();
  for (const a of appointments) {
    const existing = serviceMap.get(a.serviceId) ?? {
      name: a.service.name,
      appointments: 0,
      completed: 0,
      revenue: 0,
    };
    existing.appointments += 1;
    if (a.status === "COMPLETED") {
      existing.completed += 1;
      existing.revenue += Number(a.service.price ?? 0);
    }
    serviceMap.set(a.serviceId, existing);
  }
  const servicePerformance: ServicePerformance[] = Array.from(serviceMap.entries()).map(
    ([serviceId, data]) => ({
      serviceId,
      serviceName: data.name,
      appointments: data.appointments,
      completed: data.completed,
      revenue: data.revenue,
    }),
  );

  // Trends for last 7 days
  const trends: AppointmentTrendPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDaysToDateKey(dateKey, -i);
    const ds = startOfLocalDay(d, timezone);
    const de = endOfLocalDay(d, timezone);
    const dayApps = appointments.filter(
      (a) => new Date(a.startsAt) >= ds && new Date(a.startsAt) < de,
    );
    const dayCompleted = dayApps.filter((a) => a.status === "COMPLETED").length;
    const dayRevenue = dayCompleted > 0
      ? dayApps
          .filter((a) => a.status === "COMPLETED")
          .reduce((sum, a) => sum + Number(a.service.price ?? 0), 0)
      : 0;
    trends.push({ date: d, appointments: dayApps.length, completed: dayCompleted, revenue: dayRevenue });
  }

  return {
    overview: {
      totalAppointments: total,
      completedAppointments: completed,
      cancelledAppointments: cancelled,
      noShowAppointments: noShow,
      totalRevenue,
      averageRating: 0,
      providerCount: providers.length,
      serviceCount: services.length,
    },
    trends,
    statusBreakdown,
    providerPerformance,
    servicePerformance,
  };
}

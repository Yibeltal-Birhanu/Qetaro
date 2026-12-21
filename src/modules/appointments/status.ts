export const APPOINTMENT_STATUSES = [
  "CONFIRMED",
  "ARRIVED",
  "IN_SERVICE",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "RESCHEDULED",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Only these statuses reserve provider time. */
export const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  "CONFIRMED",
  "ARRIVED",
  "IN_SERVICE",
];

const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  CONFIRMED: ["ARRIVED", "CANCELLED", "NO_SHOW", "RESCHEDULED"],
  ARRIVED: ["IN_SERVICE", "CANCELLED", "NO_SHOW"],
  IN_SERVICE: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  RESCHEDULED: [],
};

export function canTransitionAppointment(
  from: AppointmentStatus,
  to: AppointmentStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertAppointmentTransition(
  from: AppointmentStatus,
  to: AppointmentStatus,
): void {
  if (!canTransitionAppointment(from, to)) {
    throw new Error(`Appointment cannot move from ${from} to ${to}.`);
  }
}

export function isActiveAppointmentStatus(status: AppointmentStatus): boolean {
  return ACTIVE_APPOINTMENT_STATUSES.includes(status);
}

export function isTerminalAppointmentStatus(status: AppointmentStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  CONFIRMED: "Confirmed",
  ARRIVED: "Arrived",
  IN_SERVICE: "In service",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No show",
  RESCHEDULED: "Rescheduled",
};

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

export function appointmentStatusTone(status: AppointmentStatus): StatusTone {
  switch (status) {
    case "CONFIRMED":
      return "info";
    case "ARRIVED":
      return "warning";
    case "IN_SERVICE":
      return "warning";
    case "COMPLETED":
      return "success";
    case "CANCELLED":
      return "neutral";
    case "NO_SHOW":
      return "danger";
    case "RESCHEDULED":
      return "neutral";
  }
}

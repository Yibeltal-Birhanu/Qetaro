export const QUEUE_TICKET_STATUSES = [
  "WAITING",
  "CALLED",
  "SERVING",
  "COMPLETED",
  "SKIPPED",
  "NO_SHOW",
  "CANCELLED",
] as const;

export type QueueTicketStatus = (typeof QUEUE_TICKET_STATUSES)[number];

const TRANSITIONS: Record<QueueTicketStatus, QueueTicketStatus[]> = {
  WAITING: ["CALLED", "SKIPPED", "CANCELLED"],
  CALLED: ["SERVING", "SKIPPED", "NO_SHOW"],
  SERVING: ["COMPLETED"],
  COMPLETED: [],
  SKIPPED: ["WAITING", "CANCELLED"],
  NO_SHOW: [],
  CANCELLED: [],
};

export function canTransitionQueueTicket(
  from: QueueTicketStatus,
  to: QueueTicketStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isActiveQueueStatus(status: QueueTicketStatus): boolean {
  return status === "WAITING" || status === "CALLED" || status === "SERVING";
}

/**
 * Clinics are appointment only. Walk-in queue features must never be enabled
 * for a clinic, in the API or the dashboard.
 */
export type BusinessCategory = "CLINIC" | "SALON" | "BARBERSHOP" | "SPA";

export function supportsWalkInQueue(category: BusinessCategory): boolean {
  return category !== "CLINIC";
}

export function requiresCalendarMaintenance(category: BusinessCategory): boolean {
  return category === "CLINIC";
}

export const QUEUE_STATUS_LABEL: Record<QueueTicketStatus, string> = {
  WAITING: "Waiting",
  CALLED: "Called",
  SERVING: "Serving",
  COMPLETED: "Completed",
  SKIPPED: "Skipped",
  NO_SHOW: "No show",
  CANCELLED: "Cancelled",
};

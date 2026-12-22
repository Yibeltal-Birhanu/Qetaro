import {
  Ban,
  CalendarClock,
  CircleCheck,
  Clock3,
  Play,
  TriangleAlert,
  UserCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui";
import {
  APPOINTMENT_STATUS_LABEL,
  appointmentStatusTone,
  type AppointmentStatus,
  type StatusTone,
} from "@/modules/appointments/status";

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "border-line bg-sunken text-ink-soft",
  info: "border-info/25 bg-info-soft text-info",
  success: "border-success/25 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
  danger: "border-danger/25 bg-danger-soft text-danger",
};

export function StatusPill({
  tone = "neutral",
  children,
  icon,
  className,
}: {
  tone?: StatusTone;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-micro font-medium leading-5",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

function statusIcon(status: AppointmentStatus) {
  switch (status) {
    case "CONFIRMED":
      return <CalendarClock aria-hidden="true" className="size-3" />;
    case "ARRIVED":
      return <UserCheck aria-hidden="true" className="size-3" />;
    case "IN_SERVICE":
      return <Play aria-hidden="true" className="size-3" />;
    case "COMPLETED":
      return <CircleCheck aria-hidden="true" className="size-3" />;
    case "CANCELLED":
      return <Ban aria-hidden="true" className="size-3" />;
    case "NO_SHOW":
      return <TriangleAlert aria-hidden="true" className="size-3" />;
    case "RESCHEDULED":
      return <Clock3 aria-hidden="true" className="size-3" />;
  }
}

export function AppointmentStatusPill({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  return (
    <StatusPill tone={appointmentStatusTone(status)} icon={statusIcon(status)} className={className}>
      {APPOINTMENT_STATUS_LABEL[status]}
    </StatusPill>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-success/25 bg-success-soft px-2 py-0.5 text-micro font-medium text-success",
        className,
      )}
    >
      <CircleCheck aria-hidden="true" className="size-3" />
      Verified business
    </span>
  );
}

const VERIFICATION_LABEL: Record<string, string> = {
  PENDING: "Pending review",
  PENDING_REVIEW: "Pending review",
  APPROVED: "Verified business",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

export function VerificationPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const normalized = status.toUpperCase();
  if (normalized === "APPROVED") return <VerifiedBadge className={className} />;

  const tone: StatusTone = normalized === "SUSPENDED" || normalized === "REJECTED" ? "danger" : "warning";
  const icon =
    normalized === "SUSPENDED" || normalized === "REJECTED" ? (
      <Ban aria-hidden="true" className="size-3" />
    ) : (
      <Clock3 aria-hidden="true" className="size-3" />
    );

  return (
    <StatusPill tone={tone} icon={icon} className={className}>
      {VERIFICATION_LABEL[normalized] ?? status}
    </StatusPill>
  );
}

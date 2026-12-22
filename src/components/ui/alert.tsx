import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui";

export type AlertTone = "info" | "success" | "warning" | "danger";

const TONES: Record<AlertTone, { wrap: string; icon: ReactNode }> = {
  info: {
    wrap: "border-info/25 bg-info-soft text-info",
    icon: <Info aria-hidden="true" className="size-4 shrink-0" />,
  },
  success: {
    wrap: "border-success/25 bg-success-soft text-success",
    icon: <CircleCheck aria-hidden="true" className="size-4 shrink-0" />,
  },
  warning: {
    wrap: "border-warning/30 bg-warning-soft text-warning",
    icon: <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />,
  },
  danger: {
    wrap: "border-danger/25 bg-danger-soft text-danger",
    icon: <CircleAlert aria-hidden="true" className="size-4 shrink-0" />,
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const { wrap, icon } = TONES[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-start gap-3 rounded-surface border px-3.5 py-3",
        wrap,
        className,
      )}
    >
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0 grow basis-56 text-ui leading-snug">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5 opacity-90" : ""}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

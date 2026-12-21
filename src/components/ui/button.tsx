import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/ui";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium transition-colors duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-55";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-brand bg-brand text-on-brand hover:border-brand-strong hover:bg-brand-strong disabled:border-brand disabled:bg-brand",
  secondary:
    "border-line-strong bg-surface text-ink hover:border-ink-faint hover:bg-sunken disabled:border-line-strong",
  ghost:
    "border-transparent bg-transparent text-ink-soft hover:bg-sunken hover:text-ink",
  danger:
    "border-danger bg-danger text-on-brand hover:border-danger-strong hover:bg-danger-strong disabled:border-danger disabled:bg-danger",
  inverse:
    "border-white bg-white text-night hover:bg-ink-inverse hover:border-ink-inverse",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-ui",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-lead",
};

export function buttonClass(options: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    BASE,
    VARIANTS[options.variant ?? "primary"],
    SIZES[options.size ?? "md"],
    options.className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leadingIcon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  leadingIcon,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        leadingIcon
      )}
      {children}
    </button>
  );
}

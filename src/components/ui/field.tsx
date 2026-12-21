import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/ui";

const CONTROL =
  "block w-full rounded-[6px] border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint transition-colors hover:border-ink-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-faint aria-[invalid=true]:border-danger aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger/15";

export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[13px] font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[12.5px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[12.5px] text-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  leftIcon,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { leftIcon?: React.ReactNode }) {
  return (
    <div className="relative">
      {leftIcon ? (
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint size-4 shrink-0">
          {leftIcon}
        </div>
      ) : null}
      <input
        className={cn(CONTROL, "h-10", leftIcon && "pl-9", className)}
        {...rest}
      />
    </div>
  );
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CONTROL, "min-h-24 py-2.5", className)} {...rest} />;
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CONTROL, "h-10 appearance-none pr-8", className)} {...rest}>
      {children}
    </select>
  );
}

export function Checkbox({
  id,
  label,
  description,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  description?: string;
}) {
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 rounded border-line-strong accent-[var(--color-brand)]"
        {...rest}
      />
      <label htmlFor={id} className="text-sm leading-snug text-ink">
        {label}
        {description ? (
          <span className="mt-0.5 block text-[12.5px] text-ink-faint">{description}</span>
        ) : null}
      </label>
    </div>
  );
}

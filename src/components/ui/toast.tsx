"use client";

import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/ui";

export type ToastTone = "info" | "success" | "warning" | "danger";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface Toast extends ToastInput {
  id: number;
  tone: ToastTone;
}

const TONE_ICONS: Record<ToastTone, ReactNode> = {
  info: <Info aria-hidden="true" className="size-4 shrink-0" />,
  success: <CircleCheck aria-hidden="true" className="size-4 shrink-0" />,
  warning: <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />,
  danger: <CircleAlert aria-hidden="true" className="size-4 shrink-0" />,
};

const TONE_STYLES: Record<ToastTone, string> = {
  info: "text-ink-inverse",
  success: "text-ink-inverse",
  warning: "text-ink-inverse",
  danger: "text-ink-inverse",
};

interface ToastContextValue {
  push: (toast: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}

const DANGER_TONE_CLASS: Record<ToastTone, string> = {
  info: "text-info-inverse",
  success: "text-success-inverse",
  warning: "text-warning-inverse",
  danger: "text-danger-inverse",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = nextId.current;
      nextId.current += 1;
      const toast: Toast = { ...input, tone: input.tone ?? "info", id };
      setToasts((current) => [...current.slice(-2), toast]);
      const timer = window.setTimeout(() => dismiss(id), 6000);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-4 pb-4 sm:items-end sm:pb-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "animate-rise-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-surface border border-line-inverse bg-night px-4 py-3 shadow-3",
              TONE_STYLES[toast.tone],
            )}
          >
            <span className={cn("mt-0.5", DANGER_TONE_CLASS[toast.tone])}>
              {TONE_ICONS[toast.tone]}
            </span>
            <div className="min-w-0 flex-1 text-ui leading-snug">
              <p className="font-semibold">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-ink-inverse/80">{toast.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="-mr-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-control text-ink-inverse/70 hover:bg-white/10 hover:text-ink-inverse"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

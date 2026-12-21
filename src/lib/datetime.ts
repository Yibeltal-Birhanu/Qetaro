import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

export const DEFAULT_TIMEZONE = "Africa/Addis_Ababa";
export const LOCALE_TAG = "en-GB";

export function localDateKey(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  return formatInTimeZone(date, timeZone, "yyyy-MM-dd");
}

export function startOfLocalDay(dateKey: string, timeZone = DEFAULT_TIMEZONE): Date {
  return fromZonedTime(`${dateKey}T00:00:00`, timeZone);
}

export function endOfLocalDay(dateKey: string, timeZone = DEFAULT_TIMEZONE): Date {
  const next = addDaysToDateKey(dateKey, 1);
  return fromZonedTime(`${next}T00:00:00`, timeZone);
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const base = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function weekdayOfDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

export function formatLocalTime(value: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return formatInTimeZone(date, timeZone, "HH:mm");
}

export function formatLocalDate(
  value: Date | string,
  timeZone = DEFAULT_TIMEZONE,
  pattern = "EEE d MMM",
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return formatInTimeZone(date, timeZone, pattern);
}

export function formatLocalDateTime(
  value: Date | string,
  timeZone = DEFAULT_TIMEZONE,
): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return formatInTimeZone(date, timeZone, "EEE d MMM, HH:mm");
}

export function formatLongDate(dateKey: string, timeZone = DEFAULT_TIMEZONE): string {
  return formatInTimeZone(startOfLocalDay(dateKey, timeZone), timeZone, "EEEE d MMMM yyyy");
}

export function minutesToLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function labelToMinutes(label: string): number {
  const [h, m] = label.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function formatMoney(
  amount: number | string | { toString(): string } | null,
  currency = "ETB",
): string {
  if (amount === null || amount === "") return "Price on request";
  const value = typeof amount === "number" ? amount : Number(amount.toString());
  if (Number.isNaN(value)) return "Price on request";
  const hasFraction = Math.abs(value % 1) > 0.001;
  const formatted = new Intl.NumberFormat(LOCALE_TAG, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
  return `${currency} ${formatted}`;
}

export function toZoned(value: Date | string, timeZone = DEFAULT_TIMEZONE): Date {
  const date = typeof value === "string" ? new Date(value) : value;
  return toZonedTime(date, timeZone);
}

export function isSameLocalDay(a: Date, b: Date, timeZone = DEFAULT_TIMEZONE): boolean {
  return localDateKey(a, timeZone) === localDateKey(b, timeZone);
}

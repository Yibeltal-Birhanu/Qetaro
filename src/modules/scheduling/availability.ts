import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export interface MinuteWindow {
  startMinute: number;
  endMinute: number;
}

export interface BusyInterval {
  startsAt: Date;
  endsAt: Date;
}

export interface AvailabilitySlot {
  startsAt: string;
  endsAt: string;
  timeLabel: string;
}

export type AvailabilityBlockReason =
  | "PAUSED"
  | "STALE_CALENDAR"
  | "NO_BUSINESS_HOURS"
  | "NO_PROVIDER_SCHEDULE"
  | "PAST_DATE"
  | "NO_FREE_SLOTS"
  | null;

export interface AvailabilityInput {
  dateKey: string;
  timezone: string;
  businessHours: MinuteWindow[];
  scheduleWindows: MinuteWindow[];
  blocks: BusyInterval[];
  activeAppointments: BusyInterval[];
  serviceDurationMinutes: number;
  bufferMinutes: number;
  slotIntervalMinutes: number;
  minLeadTimeMinutes: number;
  bookingHorizonDays: number;
  now: Date;
  bookingPaused: boolean;
  calendarStale: boolean;
}

export interface AvailabilityResult {
  slots: AvailabilitySlot[];
  reason: AvailabilityBlockReason;
  dayStart: string;
  dayEnd: string;
}

interface Interval {
  start: number;
  end: number;
}

const MINUTE = 60_000;

function mergeWindows(windows: Interval[]): Interval[] {
  if (windows.length === 0) return [];
  const sorted = [...windows].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const window of sorted) {
    const last = merged[merged.length - 1];
    if (last && window.start <= last.end) {
      last.end = Math.max(last.end, window.end);
    } else {
      merged.push({ ...window });
    }
  }
  return merged;
}

function intersect(a: Interval[], b: Interval[]): Interval[] {
  const result: Interval[] = [];
  for (const left of a) {
    for (const right of b) {
      const start = Math.max(left.start, right.start);
      const end = Math.min(left.end, right.end);
      if (start < end) result.push({ start, end });
    }
  }
  return mergeWindows(result);
}

function subtract(free: Interval[], busy: Interval): Interval[] {
  const result: Interval[] = [];
  for (const interval of free) {
    if (busy.end <= interval.start || busy.start >= interval.end) {
      result.push(interval);
      continue;
    }
    if (busy.start > interval.start) {
      result.push({ start: interval.start, end: Math.min(busy.start, interval.end) });
    }
    if (busy.end < interval.end) {
      result.push({ start: Math.max(busy.end, interval.start), end: interval.end });
    }
  }
  return result;
}

function localWindowToInterval(
  dateKey: string,
  timezone: string,
  window: MinuteWindow,
): Interval {
  const startLabel = minutesToTime(window.startMinute);
  const endLabel = minutesToTime(window.endMinute);
  return {
    start: fromZonedTime(`${dateKey}T${startLabel}:00`, timezone).getTime(),
    end: fromZonedTime(`${dateKey}T${endLabel}:00`, timezone).getTime(),
  };
}

function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(minutes, 24 * 60));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Pure slot generation. The server is authoritative: this same function is used
 * to render availability and to re-check a booking inside its transaction.
 */
export function calculateAvailability(input: AvailabilityInput): AvailabilityResult {
  const dayStart = fromZonedTime(`${input.dateKey}T00:00:00`, input.timezone);
  const nextDay = new Date(dayStart.getTime() + 24 * 60 * MINUTE);
  const nextKey = formatInTimeZone(nextDay, input.timezone, "yyyy-MM-dd");
  const dayEnd = fromZonedTime(`${nextKey}T00:00:00`, input.timezone);

  const empty = (reason: AvailabilityBlockReason): AvailabilityResult => ({
    slots: [],
    reason,
    dayStart: dayStart.toISOString(),
    dayEnd: dayEnd.toISOString(),
  });

  if (input.bookingPaused) return empty("PAUSED");
  if (input.calendarStale) return empty("STALE_CALENDAR");
  if (dayEnd.getTime() <= input.now.getTime()) return empty("PAST_DATE");
  if (input.businessHours.length === 0) return empty("NO_BUSINESS_HOURS");
  if (input.scheduleWindows.length === 0) return empty("NO_PROVIDER_SCHEDULE");

  const businessIntervals = mergeWindows(
    input.businessHours.map((w) => localWindowToInterval(input.dateKey, input.timezone, w)),
  );
  const scheduleIntervals = mergeWindows(
    input.scheduleWindows.map((w) => localWindowToInterval(input.dateKey, input.timezone, w)),
  );

  let free = intersect(scheduleIntervals, businessIntervals);

  const busy = [
    ...input.blocks.map((b) => ({ start: b.startsAt.getTime(), end: b.endsAt.getTime() })),
    ...input.activeAppointments.map((a) => ({
      start: a.startsAt.getTime(),
      end: a.endsAt.getTime(),
    })),
  ].sort((a, b) => a.start - b.start);

  for (const interval of busy) {
    if (interval.end <= interval.start) continue;
    free = subtract(free, interval);
  }

  const serviceMs = input.serviceDurationMinutes * MINUTE;
  const bufferMs = input.bufferMinutes * MINUTE;
  const stepMs = Math.max(5, input.slotIntervalMinutes) * MINUTE;
  const leadLimit = input.now.getTime() + input.minLeadTimeMinutes * MINUTE;
  const horizonLimit = input.now.getTime() + input.bookingHorizonDays * 24 * 60 * MINUTE;

  const slots: AvailabilitySlot[] = [];
  const seen = new Set<number>();

  for (const interval of free) {
    let cursor = interval.start;
    while (cursor + serviceMs + bufferMs <= interval.end) {
      if (!seen.has(cursor) && cursor >= leadLimit && cursor <= horizonLimit) {
        seen.add(cursor);
        slots.push({
          startsAt: new Date(cursor).toISOString(),
          endsAt: new Date(cursor + serviceMs).toISOString(),
          timeLabel: formatInTimeZone(new Date(cursor), input.timezone, "HH:mm"),
        });
      }
      cursor += stepMs;
    }
  }

  slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  if (slots.length === 0) {
    if (dayEnd.getTime() <= input.now.getTime()) return empty("PAST_DATE");
    return empty("NO_FREE_SLOTS");
  }

  return {
    slots,
    reason: null,
    dayStart: dayStart.toISOString(),
    dayEnd: dayEnd.toISOString(),
  };
}

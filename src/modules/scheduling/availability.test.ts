import { describe, expect, it } from "vitest";
import { calculateAvailability, type AvailabilityInput } from "./availability";

const TZ = "Africa/Addis_Ababa"; // UTC+3, no daylight saving
// 2026-12-21 is a Monday.
const DATE_KEY = "2026-12-21";
const at = (iso: string) => new Date(iso);

function input(overrides: Partial<AvailabilityInput> = {}): AvailabilityInput {
  return {
    dateKey: DATE_KEY,
    timezone: TZ,
    businessHours: [{ startMinute: 8 * 60, endMinute: 17 * 60 }],
    scheduleWindows: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
    blocks: [],
    activeAppointments: [],
    serviceDurationMinutes: 30,
    bufferMinutes: 0,
    slotIntervalMinutes: 30,
    minLeadTimeMinutes: 0,
    bookingHorizonDays: 30,
    now: at("2026-12-21T05:00:00.000Z"), // 08:00 local
    bookingPaused: false,
    calendarStale: false,
    ...overrides,
  };
}

const starts = (result: ReturnType<typeof calculateAvailability>) =>
  result.slots.map((slot) => slot.timeLabel);

describe("calculateAvailability", () => {
  it("intersects the provider schedule with business hours", () => {
    const result = calculateAvailability(input());
    expect(result.reason).toBeNull();
    expect(starts(result)).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
  });

  it("never offers a slot that runs past the window", () => {
    const result = calculateAvailability(
      input({ scheduleWindows: [{ startMinute: 9 * 60, endMinute: 10 * 60 + 15 }] }),
    );
    // The window closes at 10:15, so a 30 minute service can start at 09:00 or
    // 09:30 but not at 10:00.
    expect(starts(result)).toEqual(["09:00", "09:30"]);
  });

  it("subtracts breaks and blocks", () => {
    const result = calculateAvailability(
      input({
        blocks: [
          {
            startsAt: at("2026-12-21T07:00:00.000Z"), // 10:00 local
            endsAt: at("2026-12-21T07:30:00.000Z"), // 10:30 local
          },
        ],
      }),
    );
    expect(starts(result)).toEqual(["09:00", "09:30", "10:30", "11:00", "11:30"]);
  });

  it("subtracts active appointments", () => {
    const result = calculateAvailability(
      input({
        activeAppointments: [
          {
            startsAt: at("2026-12-21T06:00:00.000Z"), // 09:00 local
            endsAt: at("2026-12-21T06:30:00.000Z"),
          },
        ],
      }),
    );
    expect(starts(result)).toEqual(["09:30", "10:00", "10:30", "11:00", "11:30"]);
  });

  it("enforces the minimum lead time", () => {
    const result = calculateAvailability(
      input({
        now: at("2026-12-21T06:15:00.000Z"), // 09:15 local
        minLeadTimeMinutes: 60,
      }),
    );
    expect(starts(result)).toEqual(["10:30", "11:00", "11:30"]);
  });

  it("accounts for buffer time after the service", () => {
    const result = calculateAvailability(input({ bufferMinutes: 15 }));
    // Each slot needs 45 minutes, so 11:30 no longer fits before 12:00.
    expect(starts(result)).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
  });

  it("respects the booking horizon", () => {
    const result = calculateAvailability(
      input({ now: at("2026-12-20T05:00:00.000Z"), bookingHorizonDays: 1 }),
    );
    expect(result.slots).toEqual([]);
    expect(result.reason).toBe("NO_FREE_SLOTS");
  });

  it("blocks everything while booking is paused", () => {
    const result = calculateAvailability(input({ bookingPaused: true }));
    expect(result.slots).toEqual([]);
    expect(result.reason).toBe("PAUSED");
  });

  it("blocks a stale clinic calendar", () => {
    const result = calculateAvailability(input({ calendarStale: true }));
    expect(result.slots).toEqual([]);
    expect(result.reason).toBe("STALE_CALENDAR");
  });

  it("reports missing schedule and closed hours distinctly", () => {
    expect(calculateAvailability(input({ scheduleWindows: [] })).reason).toBe(
      "NO_PROVIDER_SCHEDULE",
    );
    expect(calculateAvailability(input({ businessHours: [] })).reason).toBe("NO_BUSINESS_HOURS");
  });

  it("returns full UTC instants alongside local labels", () => {
    const result = calculateAvailability(input());
    expect(result.slots[0]).toEqual({
      startsAt: "2026-12-21T06:00:00.000Z",
      endsAt: "2026-12-21T06:30:00.000Z",
      timeLabel: "09:00",
    });
  });

  it("returns no slots for a day that has ended", () => {
    const result = calculateAvailability(input({ now: at("2026-12-22T05:00:00.000Z") }));
    expect(result.slots).toEqual([]);
    expect(result.reason).toBe("PAST_DATE");
  });
});

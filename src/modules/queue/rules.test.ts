import { describe, expect, it } from "vitest";
import {
  canTransitionQueueTicket,
  isActiveQueueStatus,
  requiresCalendarMaintenance,
  supportsWalkInQueue,
} from "./rules";

describe("queue ticket transitions", () => {
  it("follows the main lifecycle", () => {
    expect(canTransitionQueueTicket("WAITING", "CALLED")).toBe(true);
    expect(canTransitionQueueTicket("CALLED", "SERVING")).toBe(true);
    expect(canTransitionQueueTicket("SERVING", "COMPLETED")).toBe(true);
  });

  it("rejects out-of-order transitions", () => {
    expect(canTransitionQueueTicket("WAITING", "SERVING")).toBe(false);
    expect(canTransitionQueueTicket("WAITING", "COMPLETED")).toBe(false);
    expect(canTransitionQueueTicket("COMPLETED", "WAITING")).toBe(false);
    expect(canTransitionQueueTicket("CANCELLED", "CALLED")).toBe(false);
  });

  it("lets a skipped ticket return to waiting or be cancelled", () => {
    expect(canTransitionQueueTicket("SKIPPED", "WAITING")).toBe(true);
    expect(canTransitionQueueTicket("SKIPPED", "CANCELLED")).toBe(true);
  });

  it("treats waiting, called and serving as active", () => {
    expect(isActiveQueueStatus("WAITING")).toBe(true);
    expect(isActiveQueueStatus("CALLED")).toBe(true);
    expect(isActiveQueueStatus("SERVING")).toBe(true);
    expect(isActiveQueueStatus("SKIPPED")).toBe(false);
    expect(isActiveQueueStatus("NO_SHOW")).toBe(false);
  });
});

describe("category operating model", () => {
  it("never gives clinics a walk-in queue", () => {
    expect(supportsWalkInQueue("CLINIC")).toBe(false);
    expect(supportsWalkInQueue("SALON")).toBe(true);
    expect(supportsWalkInQueue("BARBERSHOP")).toBe(true);
    expect(supportsWalkInQueue("SPA")).toBe(true);
  });

  it("requires calendar maintenance only for clinics", () => {
    expect(requiresCalendarMaintenance("CLINIC")).toBe(true);
    expect(requiresCalendarMaintenance("SALON")).toBe(false);
  });
});

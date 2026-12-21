import { describe, expect, it } from "vitest";
import {
  assertAppointmentTransition,
  canTransitionAppointment,
  isActiveAppointmentStatus,
  isTerminalAppointmentStatus,
  type AppointmentStatus,
} from "./status";

describe("appointment transitions", () => {
  it("allows the normal service path", () => {
    expect(canTransitionAppointment("CONFIRMED", "ARRIVED")).toBe(true);
    expect(canTransitionAppointment("ARRIVED", "IN_SERVICE")).toBe(true);
    expect(canTransitionAppointment("IN_SERVICE", "COMPLETED")).toBe(true);
  });

  it("allows cancelling before service starts", () => {
    expect(canTransitionAppointment("CONFIRMED", "CANCELLED")).toBe(true);
    expect(canTransitionAppointment("ARRIVED", "CANCELLED")).toBe(true);
  });

  it("rejects skipping states or leaving a terminal state", () => {
    expect(canTransitionAppointment("CONFIRMED", "COMPLETED")).toBe(false);
    expect(canTransitionAppointment("CONFIRMED", "IN_SERVICE")).toBe(false);
    expect(canTransitionAppointment("COMPLETED", "CONFIRMED")).toBe(false);
    expect(canTransitionAppointment("CANCELLED", "ARRIVED")).toBe(false);
    expect(canTransitionAppointment("NO_SHOW", "CONFIRMED")).toBe(false);
  });

  it("throws a readable error for an illegal transition", () => {
    expect(() => assertAppointmentTransition("COMPLETED", "ARRIVED")).toThrow(
      /cannot move from COMPLETED to ARRIVED/,
    );
  });

  it("reserves time only for active statuses", () => {
    expect(isActiveAppointmentStatus("CONFIRMED")).toBe(true);
    expect(isActiveAppointmentStatus("ARRIVED")).toBe(true);
    expect(isActiveAppointmentStatus("IN_SERVICE")).toBe(true);
    expect(isActiveAppointmentStatus("COMPLETED")).toBe(false);
    expect(isActiveAppointmentStatus("CANCELLED")).toBe(false);
  });

  it("marks exactly the states with no outgoing transitions as terminal", () => {
    const statuses: AppointmentStatus[] = [
      "CONFIRMED",
      "ARRIVED",
      "IN_SERVICE",
      "COMPLETED",
      "CANCELLED",
      "NO_SHOW",
      "RESCHEDULED",
    ];
    const terminal = statuses.filter(isTerminalAppointmentStatus);
    expect(terminal.sort()).toEqual(["CANCELLED", "COMPLETED", "NO_SHOW", "RESCHEDULED"]);
  });
});

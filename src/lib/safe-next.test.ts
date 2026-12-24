import { describe, expect, it } from "vitest";
import { loginDestination, safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps a same-site path", () => {
    expect(safeNext("/dashboard", "/appointments")).toBe("/dashboard");
    expect(safeNext("/b/hawassa-family-clinic/book?x=1", "/appointments")).toBe(
      "/b/hawassa-family-clinic/book?x=1",
    );
  });

  it("falls back when nothing is provided", () => {
    expect(safeNext(undefined, "/appointments")).toBe("/appointments");
    expect(safeNext("", "/appointments")).toBe("/appointments");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "/\n/other.example",
    "evil.example",
  ])("rejects %s", (value) => {
    expect(safeNext(value, "/appointments")).toBe("/appointments");
  });
});

describe("loginDestination", () => {
  it.each(["/login", "/register/?next=/login", "/admin/login", "/b/../login", "/admin", "/dashboard/calendar", "/api/v1/auth/logout"])(
    "keeps customers out of stale or incompatible destinations: %s",
    (next) => expect(loginDestination("/appointments", next)).toBe("/appointments"),
  );

  it("preserves onboarding, favorites and admin links for the right account", () => {
    expect(loginDestination("/appointments", "/business")).toBe("/business");
    expect(loginDestination("/appointments", "/favorites")).toBe("/favorites");
    expect(loginDestination("/admin", "/admin/reports")).toBe("/admin/reports");
    expect(loginDestination("/admin", "/admin/login")).toBe("/admin");
    expect(loginDestination("/admin", "/appointments")).toBe("/admin");
  });

  it.each(["/", "/appointments", "/dashboard/../appointments", "/dashboard-other"])(
    "keeps business accounts on the dashboard when returning to %s",
    (next) => expect(loginDestination("/dashboard", next)).toBe("/dashboard"),
  );

  it("preserves staff calendar links and customer booking links", () => {
    const calendar = "/dashboard/calendar?date=2026-12-22";
    expect(loginDestination("/dashboard", calendar)).toBe(calendar);
    expect(loginDestination("/appointments", "/b/clinic")).toBe("/b/clinic");
  });
});

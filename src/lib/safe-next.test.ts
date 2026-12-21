import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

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
    "evil.example",
  ])("rejects %s", (value) => {
    expect(safeNext(value, "/appointments")).toBe("/appointments");
  });
});

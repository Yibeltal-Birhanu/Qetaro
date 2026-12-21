import { describe, expect, it } from "vitest";
import { formatEthiopianPhone, normalizeEthiopianPhone } from "./phone";

describe("normalizeEthiopianPhone", () => {
  it.each([
    ["0912345678", "+251912345678"],
    ["0912 345 678", "+251912345678"],
    ["0712-345-678", "+251712345678"],
    ["+251 91 234 5678", "+251912345678"],
    ["251912345678", "+251912345678"],
    ["00251 912 345 678", "+251912345678"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeEthiopianPhone(input)).toBe(expected);
  });

  it.each(["", "123", "0812345678", "091234567", "09123456789", "not a phone"])(
    "rejects %s",
    (input) => {
      expect(normalizeEthiopianPhone(input)).toBeNull();
    },
  );
});

describe("formatEthiopianPhone", () => {
  it("renders a national number grouped 0XX XXX XXXX", () => {
    expect(formatEthiopianPhone("+251912345678")).toBe("0912 345 678");
    expect(formatEthiopianPhone("+251712345678")).toBe("0712 345 678");
  });

  it("round-trips with normalization", () => {
    const national = formatEthiopianPhone("+251912345678");
    expect(normalizeEthiopianPhone(national)).toBe("+251912345678");
  });

  it("returns anything that is not a mobile number unchanged", () => {
    expect(formatEthiopianPhone("+251111234567")).toBe("+251111234567");
  });
});

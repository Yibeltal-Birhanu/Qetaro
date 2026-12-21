/**
 * Ethiopian phone number normalization.
 * Accepts 09XXXXXXXX, 07XXXXXXXX, 09 XX XX XX XX, +251 9..., 2517...
 * Stores E.164: +2519XXXXXXXX or +2517XXXXXXXX.
 */
export function normalizeEthiopianPhone(input: string): string | null {
  const cleaned = input.replace(/[\s()\-.]/g, "").replace(/^00/, "+");

  let digits: string;
  if (cleaned.startsWith("+251")) {
    digits = cleaned.slice(4);
  } else if (cleaned.startsWith("251")) {
    digits = cleaned.slice(3);
  } else if (cleaned.startsWith("0")) {
    digits = cleaned.slice(1);
  } else {
    digits = cleaned;
  }

  if (!/^[79]\d{8}$/.test(digits)) return null;
  return `+251${digits}`;
}

export function formatEthiopianPhone(e164: string): string {
  if (!/^\+251[79]\d{8}$/.test(e164)) return e164;
  // National format is 0XX XXX XXXX (ten digits).
  const national = `0${e164.slice(4)}`;
  return `${national.slice(0, 4)} ${national.slice(4, 7)} ${national.slice(7)}`;
}

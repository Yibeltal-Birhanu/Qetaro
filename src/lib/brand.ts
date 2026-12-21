import type { BusinessCategory } from "@/modules/queue/rules";

const TONES: Record<BusinessCategory, string> = {
  CLINIC: "Clinic",
  SALON: "Salon",
  BARBERSHOP: "Barbershop",
  SPA: "Spa",
};

export function categoryLabel(category: BusinessCategory): string {
  return TONES[category];
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 160);
}

export function referenceYear(date = new Date()): string {
  return String(date.getUTCFullYear()).slice(-2);
}

export function formatAppointmentReference(sequence: number, date = new Date()): string {
  return `QT-${referenceYear(date)}-${String(sequence).padStart(6, "0")}`;
}

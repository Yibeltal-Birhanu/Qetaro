import type { BusinessCategory } from "@prisma/client";

export const businessTypes = {
  CLINIC: {
    team: "Doctors", person: "doctor", services: "Consultations",
    guidance: "Block time for phone bookings, leave and off-site visits before confirming the calendar.",
    templates: [["General consultation", 30], ["Follow-up visit", 15], ["Specialist consultation", 45]],
  },
  BARBERSHOP: {
    team: "Barbers", person: "barber", services: "Cuts & grooming",
    guidance: "Issue walk-in tickets for cuts and trims. Check each barber’s bookings before calling the next ticket.",
    templates: [["Haircut", 30], ["Beard trim", 15], ["Cut and shave", 45]],
  },
  SPA: {
    team: "Therapists", person: "therapist", services: "Treatments",
    guidance: "Allow time for room turnover between treatments. Adjust the booking buffer in Settings.",
    templates: [["Relaxation massage", 60], ["Facial", 45], ["Body scrub", 40]],
  },
  SALON: {
    team: "Stylists", person: "stylist", services: "Salon services",
    guidance: "Assign styling and colour services by specialty. Reserve enough time for processing and finishing.",
    templates: [["Wash and style", 45], ["Braiding", 120], ["Hair colouring", 90]],
  },
} as const satisfies Record<BusinessCategory, {
  team: string;
  person: string;
  services: string;
  guidance: string;
  templates: readonly (readonly [string, number])[];
}>;

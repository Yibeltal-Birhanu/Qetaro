/**
 * Demo data for local development and screenshots.
 *
 * Everything here is synthetic. Accounts share one password so a reviewer can
 * sign in quickly; nothing here resembles real customer data. Re-running the
 * script is safe: it upserts users and businesses by their fixed demo keys and
 * replaces the catalogue of the demo businesses only.
 *
 *   npm run db:seed
 */
import { PrismaClient, type BusinessCategory, type MemberRole } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { normalizeEthiopianPhone } from "../src/lib/phone";

const prisma = new PrismaClient();

/** Shared password for every demo account. Local development only. */
const DEMO_PASSWORD = "QetaroDemo!2026";
const TIMEZONE = "Africa/Addis_Ababa";

type MinuteWindow = { weekday: number; openMinute: number; closeMinute: number; isClosed: boolean };

/** Phone numbers are stored as E.164, exactly like the registration flow. */
function e164(value: string): string {
  const normalized = normalizeEthiopianPhone(value);
  if (!normalized) throw new Error(`Seed phone number is not a valid Ethiopian number: ${value}`);
  return normalized;
}

function hours(open: string, close: string, closedDays: number[] = []): MinuteWindow[] {
  const toMinutes = (value: string) => {
    const [h, m] = value.split(":").map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    openMinute: toMinutes(open),
    closeMinute: toMinutes(close),
    isClosed: closedDays.includes(weekday),
  }));
}

interface DemoService {
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
}

interface DemoProvider {
  displayName: string;
  title: string;
  specialty?: string;
  services: string[];
  schedule: { weekday: number; startMinute: number; endMinute: number }[];
}

interface DemoBusiness {
  slug: string;
  name: string;
  category: BusinessCategory;
  phone: string;
  email: string;
  description: string;
  verificationStatus: "APPROVED" | "PENDING_REVIEW";
  ownerPhone: string;
  ownerName: string;
  branch: { name: string; address: string; area: string; hours: MinuteWindow[] };
  services: DemoService[];
  providers: DemoProvider[];
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6];

const businesses: DemoBusiness[] = [
  {
    slug: "hawassa-family-clinic",
    name: "Hawassa Family Clinic",
    category: "CLINIC",
    phone: "0911200101",
    email: "hello@hawassafamilyclinic.et",
    description:
      "General practice, antenatal care and follow-up visits for families in Hawassa. Book a doctor online and arrive at your time.",
    verificationStatus: "APPROVED",
    ownerPhone: "0911000001",
    ownerName: "Dr. Hanna Girma",
    branch: {
      name: "Main branch",
      address: "Bole Road, above Awasa Pharmacy, Hawassa",
      area: "Bole",
      hours: hours("08:00", "17:00", [0]),
    },
    services: [
      {
        name: "General consultation",
        description: "New symptoms, everyday illness and referrals with a general practitioner.",
        durationMinutes: 30,
        price: 800,
      },
      {
        name: "Follow-up visit",
        description: "A shorter slot for reviews, results and repeat prescriptions.",
        durationMinutes: 20,
        price: 500,
      },
      {
        name: "Antenatal check",
        description: "Routine pregnancy review with measurements and guidance.",
        durationMinutes: 45,
        price: 1200,
      },
    ],
    providers: [
      {
        displayName: "Dr. Hanna Girma",
        title: "General practitioner",
        specialty: "Family medicine",
        services: ["General consultation", "Follow-up visit"],
        schedule: WEEKDAYS.map((weekday) => ({ weekday, startMinute: 510, endMinute: 990 })),
      },
      {
        displayName: "Dr. Samuel Bekele",
        title: "Pediatrician",
        specialty: "Child health",
        services: ["General consultation", "Follow-up visit"],
        schedule: WEEKDAYS.map((weekday) => ({ weekday, startMinute: 540, endMinute: 960 })),
      },
      {
        displayName: "Dr. Meron Tadesse",
        title: "Gynecologist",
        specialty: "Antenatal care",
        services: ["Antenatal check", "Follow-up visit"],
        schedule: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 540, endMinute: 900 })),
      },
    ],
  },
  {
    slug: "lulu-beauty-lounge",
    name: "Lulu Beauty Lounge",
    category: "SALON",
    phone: "0911200202",
    email: "book@lulubeauty.et",
    description:
      "Hair, nails and facials in a calm studio near the lake. Walk in and take a number, or book a time in advance.",
    verificationStatus: "APPROVED",
    ownerPhone: "0911000002",
    ownerName: "Mimi Tesfaye",
    branch: {
      name: "Lake view studio",
      address: "Tana Street, near Lakeside Park, Hawassa",
      area: "Tana",
      hours: hours("09:00", "19:00", []),
    },
    services: [
      {
        name: "Wash and style",
        description: "Shampoo, scalp care and a blow dry or braid.",
        durationMinutes: 45,
        price: 600,
      },
      {
        name: "Manicure",
        description: "File, cuticle care and polish of your choice.",
        durationMinutes: 40,
        price: 450,
      },
      {
        name: "Facial",
        description: "Cleanse, exfoliate and moisturise for a refreshed complexion.",
        durationMinutes: 60,
        price: 900,
      },
    ],
    providers: [
      {
        displayName: "Mimi Tesfaye",
        title: "Senior stylist",
        services: ["Wash and style", "Facial"],
        schedule: WEEKDAYS.map((weekday) => ({ weekday, startMinute: 540, endMinute: 1110 })),
      },
      {
        displayName: "Eva Rahman",
        title: "Nail technician",
        services: ["Manicure"],
        schedule: WEEKDAYS.map((weekday) => ({ weekday, startMinute: 600, endMinute: 1080 })),
      },
    ],
  },
  {
    slug: "fade-house-barbershop",
    name: "Fade House Barbershop",
    category: "BARBERSHOP",
    phone: "0911200303",
    email: "cut@fadehouse.et",
    description:
      "Precision fades, beard trims and kids cuts on Messenger Street. Book a chair or join the walk-in list.",
    verificationStatus: "APPROVED",
    ownerPhone: "0911000003",
    ownerName: "Kaleb Alemu",
    branch: {
      name: "Messenger Street",
      address: "Messenger Street, opposite the post office, Hawassa",
      area: "Center",
      hours: hours("09:00", "20:00", []),
    },
    services: [
      {
        name: "Haircut",
        description: "Consultation, cut and finish with your barber.",
        durationMinutes: 30,
        price: 350,
      },
      {
        name: "Beard trim",
        description: "Shape, line-up and a hot towel finish.",
        durationMinutes: 15,
        price: 150,
      },
      {
        name: "Kids cut",
        description: "A patient cut for children under twelve.",
        durationMinutes: 30,
        price: 300,
      },
    ],
    providers: [
      {
        displayName: "Kaleb Alemu",
        title: "Master barber",
        services: ["Haircut", "Beard trim"],
        schedule: WEEKDAYS.map((weekday) => ({ weekday, startMinute: 540, endMinute: 1170 })),
      },
      {
        displayName: "Dawit Tesfaye",
        title: "Barber",
        services: ["Haircut", "Kids cut"],
        schedule: [2, 3, 4, 5, 6, 0].map((weekday) => ({ weekday, startMinute: 600, endMinute: 1140 })),
      },
    ],
  },
  {
    slug: "hawassa-skin-and-laser",
    name: "Hawassa Skin and Laser",
    category: "CLINIC",
    phone: "0911200404",
    email: "care@skinlaser.et",
    description:
      "Dermatology consultations and laser treatments. Application submitted for review.",
    verificationStatus: "PENDING_REVIEW",
    ownerPhone: "0911000004",
    ownerName: "Dr. Abel Wolde",
    branch: {
      name: "Consulting rooms",
      address: "Shashemene Road, Hawassa",
      area: "Shashemene Road",
      hours: hours("08:30", "16:30", [0]),
    },
    services: [
      {
        name: "Skin consultation",
        description: "Assessment and treatment plan with a dermatologist.",
        durationMinutes: 30,
        price: 1000,
      },
    ],
    providers: [
      {
        displayName: "Dr. Abel Wolde",
        title: "Dermatologist",
        specialty: "Skin health",
        services: ["Skin consultation"],
        schedule: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 510, endMinute: 960 })),
      },
    ],
  },
];

interface DemoUser {
  phone: string;
  fullName: string;
  isPlatformAdmin?: boolean;
  email?: string;
}

const users: DemoUser[] = [
  { phone: "0900000001", fullName: "Qetaro Platform Admin", isPlatformAdmin: true, email: "admin@qetaro.et" },
  ...businesses.map((business) => ({
    phone: business.ownerPhone,
    fullName: business.ownerName,
    email: business.email,
  })),
  { phone: "0911000005", fullName: "Rahel Bekele", email: "rahel@hawassafamilyclinic.et" },
  { phone: "0912000001", fullName: "Sara Tesfaye", email: "sara.tesfaye@example.com" },
  { phone: "0912000002", fullName: "Yonas Getachew", email: "yonas.getachew@example.com" },
  { phone: "0912000003", fullName: "Liya Haile", email: "liya.haile@example.com" },
];

async function upsertUser(user: DemoUser): Promise<string> {
  const phone = e164(user.phone);
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const row = await prisma.user.upsert({
    where: { phone },
    update: { fullName: user.fullName, isPlatformAdmin: user.isPlatformAdmin ?? false },
    create: {
      phone,
      fullName: user.fullName,
      email: user.email ?? null,
      isPlatformAdmin: user.isPlatformAdmin ?? false,
      passwordHash,
    },
    select: { id: true },
  });
  return row.id;
}

async function addMember(businessId: string, userId: string, role: MemberRole): Promise<void> {
  await prisma.businessMember.upsert({
    where: { businessId_userId: { businessId, userId } },
    update: { role, status: "ACTIVE" },
    create: { businessId, userId, role, status: "ACTIVE" },
  });
}

async function seedBusiness(business: DemoBusiness, ownerId: string): Promise<void> {
  const row = await prisma.business.upsert({
    where: { slug: business.slug },
    update: {
      name: business.name,
      category: business.category,
      phone: e164(business.phone),
      email: business.email,
      description: business.description,
      verificationStatus: business.verificationStatus,
      verifiedAt: business.verificationStatus === "APPROVED" ? new Date() : null,
      verificationNote: null,
    },
    create: {
      legacyAccess: true,
      slug: business.slug,
      name: business.name,
      category: business.category,
      phone: e164(business.phone),
      email: business.email,
      description: business.description,
      verificationStatus: business.verificationStatus,
      verifiedAt: business.verificationStatus === "APPROVED" ? new Date() : null,
    },
    select: { id: true },
  });

  await addMember(row.id, ownerId, "OWNER");
  if (business.slug === "hawassa-family-clinic") {
    const receptionist = await prisma.user.findUnique({ where: { phone: e164("0911000005") } });
    if (receptionist) await addMember(row.id, receptionist.id, "RECEPTIONIST");
  }

  // Clinics gate online booking on calendar freshness, so the demo clinic is
  // reviewed today and stays bookable after a day or two.
  await prisma.businessSettings.upsert({
    where: { businessId: row.id },
    update: { calendarReviewedAt: new Date() },
    create: { businessId: row.id, calendarReviewedAt: new Date() },
  });

  // Branches have no natural key, so the demo branch is found by name instead.
  const existingBranch = await prisma.branch.findFirst({
    where: { businessId: row.id, name: business.branch.name },
    select: { id: true },
  });
  const branchId =
    existingBranch?.id ??
    (
      await prisma.branch.create({
        data: {
          businessId: row.id,
          name: business.branch.name,
          address: business.branch.address,
          area: business.branch.area,
          timezone: TIMEZONE,
          isActive: true,
        },
        select: { id: true },
      })
    ).id;

  await prisma.branchHours.deleteMany({ where: { branchId } });
  await prisma.branchHours.createMany({
    data: business.branch.hours.map((hour) => ({ branchId, ...hour })),
  });

  // The catalogue of a demo business is owned by this script.
  const oldServices = await prisma.service.findMany({ where: { branchId }, select: { id: true } });
  const serviceIds = oldServices.map((service) => service.id);
  if (serviceIds.length > 0) {
    await prisma.appointment.deleteMany({ where: { serviceId: { in: serviceIds } } });
    await prisma.employeeService.deleteMany({ where: { serviceId: { in: serviceIds } } });
    await prisma.service.deleteMany({ where: { id: { in: serviceIds } } });
  }

  const oldEmployees = await prisma.employee.findMany({ where: { branchId }, select: { id: true } });
  const employeeIds = oldEmployees.map((employee) => employee.id);
  if (employeeIds.length > 0) {
    await prisma.availabilityBlock.deleteMany({ where: { employeeId: { in: employeeIds } } });
    await prisma.employeeSchedule.deleteMany({ where: { employeeId: { in: employeeIds } } });
    await prisma.employee.deleteMany({ where: { id: { in: employeeIds } } });
  }

  const serviceIdByName = new Map<string, string>();
  for (const [index, service] of business.services.entries()) {
    const created = await prisma.service.create({
      data: {
        branchId,
        name: service.name,
        description: service.description,
        durationMinutes: service.durationMinutes,
        price: service.price,
        currency: "ETB",
        sortOrder: index,
        active: true,
      },
      select: { id: true },
    });
    serviceIdByName.set(service.name, created.id);
  }

  for (const provider of business.providers) {
    const employee = await prisma.employee.create({
      data: {
        branchId,
        displayName: provider.displayName,
        title: provider.title,
        specialty: provider.specialty ?? null,
        active: true,
      },
      select: { id: true },
    });

    const links = provider.services
      .map((name) => serviceIdByName.get(name))
      .filter((id): id is string => Boolean(id));
    if (links.length > 0) {
      await prisma.employeeService.createMany({
        data: links.map((serviceId) => ({ employeeId: employee.id, serviceId })),
        skipDuplicates: true,
      });
    }

    await prisma.employeeSchedule.createMany({
      data: provider.schedule.map((entry) => ({ employeeId: employee.id, ...entry })),
    });
  }
}

/** One upcoming and one completed appointment so the dashboard is not empty. */
async function seedAppointments(): Promise<void> {
  const clinic = await prisma.business.findUnique({
    where: { slug: "hawassa-family-clinic" },
    include: { branches: true },
  });
  const customer = await prisma.user.findUnique({ where: { phone: e164("0912000001") } });
  const provider = await prisma.employee.findFirst({
    where: { displayName: "Dr. Hanna Girma", branch: { businessId: clinic?.id } },
  });
  const service = await prisma.service.findFirst({
    where: { name: "General consultation", branch: { businessId: clinic?.id } },
  });
  const branchId = clinic?.branches[0]?.id;
  if (!clinic || !customer || !provider || !service || !branchId) return;

  const existing = await prisma.appointment.count({ where: { branchId } });
  if (existing > 0) return;

  const reference = async () => {
    const rows = await prisma.$queryRaw<{ value: bigint }[]>`
      SELECT nextval('appointment_reference_seq') AS value
    `;
    const value = Number(rows[0]?.value ?? 0n);
    return `QT-${String(new Date().getUTCFullYear()).slice(-2)}-${String(value).padStart(6, "0")}`;
  };

  // The demo appointment lands on the next day the doctor actually works, so
  // the dashboard never shows a booking outside a schedule.
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  while (tomorrow.getUTCDay() === 0) tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const start = new Date(
    Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate(), 6, 30, 0),
  );
  const end = new Date(start.getTime() + service.durationMinutes * 60_000);

  const appointment = await prisma.appointment.create({
    data: {
      branchId,
      employeeId: provider.id,
      serviceId: service.id,
      customerId: customer.id,
      startsAt: start,
      endsAt: end,
      status: "CONFIRMED",
      source: "ONLINE",
      reference: await reference(),
      customerNote: "First visit, bringing previous lab results.",
    },
  });

  await prisma.appointmentStatusHistory.create({
    data: { appointmentId: appointment.id, fromStatus: null, toStatus: "CONFIRMED" },
  });
}

async function main(): Promise<void> {
  for (const user of users) {
    await upsertUser(user);
  }

  for (const business of businesses) {
    const owner = await prisma.user.findUnique({ where: { phone: e164(business.ownerPhone) } });
    if (!owner) throw new Error(`Missing demo owner ${business.ownerPhone}`);
    await seedBusiness(business, owner.id);
  }

  await seedAppointments();

  console.log("Seed complete.");
  console.log(`  Sign in at /login with any demo account.`);
  console.log(`  Platform admin sign in: /admin/login`);
  console.log(`  Password for all demo accounts: ${DEMO_PASSWORD}`);
  console.log(`  Platform admin: 0900000001`);
  console.log(`  Clinic owner:   0911000001   Receptionist: 0911000005`);
  console.log(`  Salon owner:    0911000002   Barber owner: 0911000003`);
  console.log(`  Customers:      0912000001, 0912000002, 0912000003`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

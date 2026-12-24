/**
 * End-to-end smoke check against a running server (`npm run dev` or `npm start`).
 * It exercises the pages and the API the way a browser would, including the
 * booking transaction, retry safety, concurrency and tenant isolation.
 *
 *   node scripts/smoke.mjs
 *
 * Exits non-zero if any check fails. Requires a seeded database.
 */
import { PrismaClient } from "@prisma/client";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const PASSWORD = "QetaroDemo!2026";

const prisma = new PrismaClient();
let failures = 0;
const prefix = `smoke-${Date.now()}-`;
let complimentary;

function check(name, condition, detail = "") {
  const mark = condition ? "ok  " : "FAIL";
  if (!condition) failures += 1;
  console.log(`${mark} ${name}${condition || !detail ? "" : ` — ${detail}`}`);
}

function dateKeyAfter(days) {
  const shifted = new Date(Date.now() + days * 24 * 3600 * 1000 + 3 * 3600 * 1000);
  return shifted.toISOString().slice(0, 10);
}

async function call(path, { method = "GET", body, cookie } = {}) {
  const headers = { accept: "application/json" };
  if (body) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* HTML response */
  }
  return { status: response.status, setCookie: response.headers.get("set-cookie"), json, text };
}

async function login(phone) {
  const result = await call("/api/v1/auth/login", {
    method: "POST",
    body: { phone, password: PASSWORD },
  });
  if (result.status !== 200) throw new Error(`login failed for ${phone}: ${result.status}`);
  return (result.setCookie ?? "").split(";")[0];
}

async function page(path, cookie) {
  const headers = cookie ? { cookie } : {};
  const response = await fetch(`${BASE}${path}`, { headers, redirect: "manual" });
  return { status: response.status, body: await response.text() };
}

async function main() {
  // --- Public pages -------------------------------------------------------
  const home = await page("/");
  check("GET / returns 200", home.status === 200, String(home.status));
  check("directory lists the demo clinic", home.body.includes("Hawassa Family Clinic"));

  const profile = await page("/b/hawassa-family-clinic");
  check("GET /b/hawassa-family-clinic returns 200", profile.status === 200, String(profile.status));
  check("profile shows a service", profile.body.includes("General consultation"));

  const booking = await page("/b/hawassa-family-clinic/book");
  check("GET /b/hawassa-family-clinic/book returns 200", booking.status === 200, String(booking.status));

  // --- Login --------------------------------------------------------------
  const customerCookie = await login("0912000001");
  check("customer login sets a session cookie", customerCookie.includes("qetaro_session"));

  const badLogin = await call("/api/v1/auth/login", {
    method: "POST",
    body: { phone: "0912000001", password: "wrong-password" },
  });
  check("wrong password is rejected", badLogin.status === 401, String(badLogin.status));

  // --- Availability -------------------------------------------------------
  const clinic = await prisma.business.findUnique({
    where: { slug: "hawassa-family-clinic" },
    include: { branches: { include: { services: true, employees: true } } },
  });
  const branch = clinic?.branches[0];
  const service = branch?.services.find((row) => row.name === "General consultation");
  const provider = branch?.employees.find((row) => row.displayName === "Dr. Hanna Girma");
  if (!branch || !service || !provider) throw new Error("seed data is incomplete");

  // The first working day with enough free slots (the seed books one of them).
  let dateKey = null;
  let slots = [];
  for (let day = 1; day <= 10 && !dateKey; day += 1) {
    const candidate = dateKeyAfter(day);
    const availability = await call(
      `/api/v1/providers/${provider.id}/availability?serviceId=${service.id}&date=${candidate}`,
    );
    const candidateSlots = availability.json?.slots ?? [];
    if (availability.status === 200 && candidateSlots.length >= 4) {
      dateKey = candidate;
      slots = candidateSlots;
    }
  }
  check("availability returns slots", Boolean(dateKey) && slots.length > 0, `${dateKey}, ${slots.length} slots`);

  const seeded = await prisma.appointment.findFirst({
    where: { employeeId: provider.id },
    orderBy: { startsAt: "asc" },
  });
  const seededStartsAt = seeded?.startsAt.toISOString() ?? null;
  check("the seed created an appointment", Boolean(seeded), seededStartsAt ?? "none");

  const openSlots = slots.filter((slot) => slot.startsAt !== seededStartsAt);
  const durationMs = service.durationMinutes * 60_000;
  const taken = seeded
    ? [[Date.parse(seededStartsAt), Date.parse(seededStartsAt) + durationMs]]
    : [];
  const pick = () => {
    const slot = openSlots.find((candidate) => {
      const start = Date.parse(candidate.startsAt);
      const end = start + durationMs;
      return !taken.some(([busyStart, busyEnd]) => start < busyEnd && busyStart < end);
    });
    if (slot) taken.push([Date.parse(slot.startsAt), Date.parse(slot.startsAt) + durationMs]);
    return slot;
  };

  const freeSlot = pick();
  check("a slot other than the seeded appointment is free", Boolean(freeSlot));

  // Every appointment this run creates is removed at the end, so the script is
  // repeatable without resetting the database.

  // --- Booking, retry safety and concurrency ------------------------------
  // Exercise retries and concurrency without initiating a real checkout.
  complimentary = await prisma.service.create({ data: {
    branchId: branch.id, name: "Smoke test consultation", price: 0,
    durationMinutes: service.durationMinutes, employeeServices: { create: { employeeId: provider.id } },
  } });
  const idempotencyKey = `${prefix}a`;
  const slot = {
    providerId: provider.id,
    serviceId: complimentary.id, expectedTotal: "0",
    branchId: branch.id,
    startsAt: freeSlot.startsAt,
    idempotencyKey,
  };
  const admin = await login("0900000001");
  const denied = await call("/api/v1/appointments", {
    method: "POST", cookie: admin, body: slot,
  });
  check("platform admin cannot book an available slot", denied.status === 403, String(denied.status));
  const first = await call("/api/v1/appointments", {
    method: "POST", cookie: customerCookie, body: slot,
  });
  check("booking returns 201", first.status === 201, `${first.status} ${JSON.stringify(first.json)}`);
  check("booking returns a QT reference", /^QT-\d{2}-\d{6}$/.test(first.json?.reference ?? ""),
    first.json?.reference ?? "");

  const repeat = await call("/api/v1/appointments", {
    method: "POST",
    cookie: customerCookie,
    body: {
      providerId: provider.id,
      serviceId: complimentary.id, expectedTotal: "0",
      branchId: branch.id,
      startsAt: freeSlot.startsAt,
      idempotencyKey,
    },
  });
  check("repeating the key returns the original booking with 200",
    repeat.status === 200 && repeat.json?.replayed === true,
    `${repeat.status} ${JSON.stringify(repeat.json)}`);

  const counted = await prisma.appointment.count({
    where: { employeeId: provider.id, startsAt: new Date(freeSlot.startsAt) },
  });
  check("the retry created no second appointment", counted === 1, String(counted));

  const secondSlot = pick();
  const secondCustomer = await login("0912000003");
  const [left, right] = await Promise.all([
    call("/api/v1/appointments", {
      method: "POST",
      cookie: secondCustomer,
      body: {
        providerId: provider.id,
        serviceId: complimentary.id, expectedTotal: "0",
        branchId: branch.id,
        startsAt: secondSlot.startsAt,
        idempotencyKey: `${prefix}b`,
      },
    }),
    call("/api/v1/appointments", {
      method: "POST",
      cookie: secondCustomer,
      body: {
        providerId: provider.id,
        serviceId: complimentary.id, expectedTotal: "0",
        branchId: branch.id,
        startsAt: secondSlot.startsAt,
        idempotencyKey: `${prefix}c`,
      },
    }),
  ]);
  const statuses = [left.status, right.status].sort((a, b) => a - b);
  check("one of two concurrent bookings wins with 201", statuses.includes(201), statuses.join(","));
  check("the loser receives 409", statuses.includes(409), statuses.join(","));

  const overlap = await prisma.$queryRaw`
    SELECT count(*)::int AS count
    FROM appointments
    WHERE employee_id = ${provider.id}::uuid
      AND status IN ('CONFIRMED', 'ARRIVED', 'IN_SERVICE')
      AND tstzrange(starts_at, ends_at, '[)') && tstzrange(${new Date(secondSlot.startsAt)}, ${new Date(new Date(secondSlot.startsAt).getTime() + service.durationMinutes * 60000)}, '[)')
  `;
  check("no overlapping active appointment exists", Number(overlap[0]?.count ?? 0) === 1,
    String(overlap[0]?.count));

  // --- Tenant isolation ---------------------------------------------------
  const salonOwner = await login("0911000002");
  const crossTenant = await call("/api/v1/business/appointments", {
    method: "POST",
    cookie: salonOwner,
    body: {
      providerId: provider.id,
      serviceId: complimentary.id,
      customerPhone: "0912000003",
      startsAt: slots[slots.length - 1].startsAt,
    },
  });
  check("a salon owner cannot book a clinic provider", crossTenant.status === 404,
    String(crossTenant.status));

  // --- Staff booking for a registered customer ----------------------------
  const clinicOwner = await login("0911000001");
  const staffSlot = pick();
  const staffBooking = await call("/api/v1/business/appointments", {
    method: "POST",
    cookie: clinicOwner,
    body: {
      providerId: provider.id,
      serviceId: complimentary.id,
      customerPhone: "0912000002",
      startsAt: staffSlot.startsAt,
    },
  });
  check("clinic staff can book for a registered customer", staffBooking.status === 201,
    `${staffBooking.status} ${JSON.stringify(staffBooking.json)}`);

  // --- Dashboards and admin ----------------------------------------------
  const dashboard = await page("/dashboard", clinicOwner);
  check("GET /dashboard as the clinic owner returns 200", dashboard.status === 200,
    String(dashboard.status));

  const appointmentsPage = await page("/appointments", customerCookie);
  check("GET /appointments as the customer returns 200", appointmentsPage.status === 200,
    String(appointmentsPage.status));
  check("customer sees their own booking reference",
    appointmentsPage.body.includes(first.json?.reference ?? "__none__"));

  const adminPage = await page("/admin", admin);
  check("GET /admin as the platform admin returns 200", adminPage.status === 200,
    String(adminPage.status));
  check("admin queue shows the pending application",
    adminPage.body.includes("Hawassa Skin and Laser"));

  const notAdmin = await page("/admin", customerCookie);
  // Next.js answers a document request with 200 and performs redirect() on the
  // client, so the check asserts what matters: no admin content is sent and the
  // redirect target is the home page.
  check("GET /admin as a customer sends no admin content",
    !notAdmin.body.includes("Business verification") &&
      (notAdmin.body.includes("NEXT_REDIRECT;replace;/;") || [302, 303, 307].includes(notAdmin.status)),
    `status ${notAdmin.status}`);

  console.log(failures === 0 ? "\nAll smoke checks passed." : `\n${failures} check(s) failed.`);
}

/** Removes the appointments and idempotency keys this run created. */
async function cleanup() {
  if (!complimentary) return;
  await prisma.idempotencyKey.deleteMany({ where: { key: { startsWith: prefix } } });
  await prisma.appointment.deleteMany({ where: { serviceId: complimentary.id } });
  await prisma.service.delete({ where: { id: complimentary.id } });
}

main()
  .catch((error) => {
    console.error(error);
    failures += 1;
  })
  .finally(async () => {
    await cleanup().catch((error) => {
      console.error("cleanup failed:", error);
      failures += 1;
    });
    await prisma.$disconnect();
    process.exit(failures === 0 ? 0 : 1);
  });

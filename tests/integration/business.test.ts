import { favorites, setFavorite } from "@/modules/directory/favorites";
import { managePhoto } from "@/modules/directory/photos";
import { getBusinessProfile } from "@/modules/directory/directory.service";
import { listCustomerAppointments } from "@/modules/appointments/customer.service";
import { startDeposit, verifyDeposit } from "@/modules/appointments/deposits";
import { cancelAppointment, createAppointment, rescheduleAppointment } from "@/modules/appointments/booking";
import { createProvider, listBusinessProviders, getProviderAvailability } from "@/modules/scheduling/scheduling.service";
import sharp from "sharp";
import { approveBusiness, rejectBusiness } from "@/modules/admin/admin.service";
import { prepareIdentity, replaceIdentity, viewIdentity } from "@/modules/onboarding/identity";
import { randomBytes, randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { applyForBusiness } from "@/modules/onboarding/service";
import { simulatePlan, cancelCheckout, startCheckout, verifyCheckout } from "@/modules/billing/chapa";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { searchBusinesses } from "@/modules/directory/directory.service";
import { manageTicket, queueContext } from "@/modules/queue/service";

const users: string[] = [];
const testKey = randomBytes(32).toString("base64");

async function attachIdentity(data: FormData) {
  vi.stubEnv("BUSINESS_ID_KEY", testKey);
  const fixture = await sharp({ create: { width: 640, height: 380, channels: 3, background: "#306050" } })
    .png().toBuffer();
  data.set("tin", "0012345678");
  data.set("idPhoto", new File([new Uint8Array(fixture)], "sample.png", { type: "image/png" }));
}

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  const members = await db.businessMember.findMany({ where: { userId: { in: users } } });
  const ids = members.map((item) => item.businessId);
  await db.appointmentDeposit.deleteMany({ where: { customerId: { in: users } } });
  await db.appointment.deleteMany({ where: { customerId: { in: users } } });
  await db.notificationOutbox.deleteMany({ where: { userId: { in: users } } });
  await db.businessPayment.deleteMany({ where: { businessId: { in: ids } } });
  await db.auditLog.deleteMany({ where: { businessId: { in: ids } } });
  await db.queueTicket.deleteMany({ where: { businessId: { in: ids } } });
  await db.business.deleteMany({ where: { id: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  users.length = 0;
});

async function setup(category: "SPA" | "CLINIC" | "BARBERSHOP", home = false) {
  const name = randomUUID();
  const user = await db.user.create({ data: {
    fullName: "Test Owner", phone: name.slice(0, 18), passwordHash: "unused",
  } });
  users.push(user.id);
  const data = new FormData();
  const values = { name, category, area: "Test area", address: "Test address", description: "Test business",
    phone: "0912345678", email: "", provider: "Test provider", service: "Session",
    duration: "45", price: "", weekday: "1", open: "08:00", close: "17:00" };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  await attachIdentity(data);
  if (home) {
    data.set("homeVisits", "on");
    data.delete("address");
    data.delete("tin");
    data.set("price", "350");
  }
  await applyForBusiness(user.id, data);
  await expect(applyForBusiness(user.id, data)).rejects.toMatchObject({ status: 409 });
  const business = await db.business.findFirstOrThrow({ where: { name } });
  return { owner: user.id, id: business.id, name };
}

it("checks ownership and payment, credits concurrent callbacks once, and enforces expiry", async () => {
  const { owner, id, name } = await setup("SPA");
  const other = await setup("CLINIC");
  vi.stubEnv("CHAPA_SECRET_KEY", "CHASECK_TEST-simulated");
  vi.stubEnv("APP_URL", "http://localhost:3000");
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  await expect(startCheckout(owner, id, 1)).rejects.toThrow();
  await db.business.update({ where: { id }, data: { verificationStatus: "APPROVED" } });
  await expect(startCheckout(other.owner, id, 1)).rejects.toThrow();
  await expect(startCheckout(owner, id, 2)).rejects.toThrow();
  await expect(resolveBusinessForRequest(owner)).rejects.toMatchObject({ status: 403 });
  expect(await searchBusinesses({ q: name })).toHaveLength(0);
  const response = (data: object) => Response.json({ status: "success", data });
  mock.mockResolvedValueOnce(response({ checkout_url: "https://checkout.chapa.co/test" }));
  const url = await startCheckout(owner, id, 8);
  expect(await startCheckout(owner, id, 8)).toBe(url);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mock.mock.calls[0]![1].body)).toMatchObject({ amount: "8000.00", currency: "ETB" });
  const payment = await db.businessPayment.findFirstOrThrow({ where: { businessId: id } });
  const verified = { reference: randomUUID(), status: "success", tx_ref: payment.id, currency: "ETB", amount: "8000.00" };
  for (const wrong of [{ amount: 1 }, { tx_ref: randomUUID() }, { currency: "USD" }, { mode: "live" }]) {
    mock.mockResolvedValueOnce(response({ ...verified, ...wrong }));
    await expect(verifyCheckout(payment.id)).rejects.toThrow();
  }
  expect(await verifyCheckout(payment.id, other.id)).toBe(false);
  mock.mockResolvedValueOnce(response({ ...verified, status: "pending" }));
  expect(await verifyCheckout(payment.id)).toBe(false);
  await expect(resolveBusinessForRequest(owner)).rejects.toMatchObject({ status: 403 });
  mock.mockImplementation(async () => response(verified));
  await Promise.all([verifyCheckout(payment.id), verifyCheckout(payment.id)]);
  expect(await db.auditLog.count({ where: { businessId: id, action: "subscription.paid" } })).toBe(1);
  const receipt = await db.businessPayment.findUniqueOrThrow({ where: { id: payment.id }, include: { business: true } });
  expect(receipt.coverageEnd).not.toBeNull();
  expect(receipt.coverageEnd).toEqual(receipt.business.paidUntil);
  expect(await searchBusinesses({ q: name })).toHaveLength(1);
  expect((await resolveBusinessForRequest(owner)).enabled).toBe(true);
  await expect(resolveBusinessForRequest(other.owner, id)).rejects.toMatchObject({ status: 404 });
  mock.mockResolvedValueOnce(response({ checkout_url: "https://checkout.chapa.co/new" }));
  await startCheckout(owner, id, 12);
  const renewal = await db.businessPayment.findFirstOrThrow({ where: { businessId: id, status: "PENDING" } });
  await expect(cancelCheckout(other.owner, id, renewal.id)).rejects.toThrow();
  mock.mockResolvedValueOnce(response({}));
  await cancelCheckout(owner, id, renewal.id);
  expect(mock).toHaveBeenLastCalledWith(`https://api.chapa.co/v1/transaction/cancel/${renewal.id}`,
    expect.objectContaining({ method: "PUT" }));
  expect(await db.businessPayment.count({ where: { businessId: id, status: "PENDING" } })).toBe(0);
  await db.business.update({ where: { id }, data: { paidUntil: new Date(0) } });
  await expect(resolveBusinessForRequest(owner, id)).rejects.toMatchObject({ status: 403 });
  expect(await searchBusinesses({ q: name })).toHaveLength(0);
});

it("blocks clinic queues, checks tenant services and issues one ticket per request", async () => {
  const spa = await setup("SPA");
  const clinic = await setup("CLINIC");
  await db.business.updateMany({ where: { id: { in: [spa.id, clinic.id] } },
    data: { verificationStatus: "APPROVED", paidUntil: new Date(Date.now() + 60000) } });
  await expect(queueContext(clinic.owner)).rejects.toMatchObject({ status: 403 });
  const data = new FormData();
  data.set("action", "issue");
  data.set("id", randomUUID());
  for (const tenant of [clinic, spa]) {
    const service = await db.service.findFirstOrThrow({ where: { branch: { businessId: tenant.id } } });
    data.set("serviceId", service.id);
    if (tenant === clinic) await expect(manageTicket(spa.owner, data)).rejects.toMatchObject({ status: 404 });
  }
  await Promise.all([manageTicket(spa.owner, data), manageTicket(spa.owner, data)]);
  expect(await db.queueTicket.count({ where: { businessId: spa.id } })).toBe(1);
  data.set("action", "change");
  data.set("status", "COMPLETED");
  await expect(manageTicket(spa.owner, data)).rejects.toMatchObject({ status: 409 });
  for (const status of ["CALLED", "SERVING", "COMPLETED"]) {
    data.set("status", status);
    await manageTicket(spa.owner, data);
  }
  expect(await db.queueEvent.count({ where: { actorId: spa.owner } })).toBe(4);
});

it("validates real raster content, size and TIN before accepting documents", async () => {
  const form = new FormData();
  const owner = randomUUID();
  await attachIdentity(form);
  form.set("tin", "short");
  await expect(prepareIdentity(form, owner)).rejects.toMatchObject({ status: 400 });
  form.set("tin", "0000000001");
  form.delete("idPhoto");
  await expect(prepareIdentity(form, owner)).rejects.toMatchObject({ status: 400 });
  for (const bytes of [Buffer.from("fake"), Buffer.from("ffd8ff", "hex"), Buffer.alloc(5 * 1024 * 1024 + 1)]) {
    form.set("idPhoto", new File([new Uint8Array(bytes)], "sample.jpg", { type: "image/jpeg" }));
    await expect(prepareIdentity(form, owner)).rejects.toMatchObject({ status: 400 });
  }
});

it("restricts ID viewing and checks the reviewing admin and current document version", async () => {
  const { owner, id } = await setup("CLINIC");
  const admin = await db.user.create({ data: {
    fullName: "Test Reviewer", phone: randomUUID().slice(0, 18), passwordHash: "unused", isPlatformAdmin: true,
  } });
  users.push(admin.id);
  const row = await db.businessIdentity.findUniqueOrThrow({ where: { businessId: id } });
  expect(Buffer.from(row.payload).includes("0012345678")).toBe(false);
  await expect(viewIdentity(id, owner)).rejects.toMatchObject({ status: 403 });
  await expect(approveBusiness(id, admin.id, row.revision)).rejects.toMatchObject({ status: 409 });
  const before = await viewIdentity(id, admin.id);
  expect(before.tin).toBe("0012345678");
  expect(before.image).toMatch(/^data:image\/jpeg;base64,/);
  await rejectBusiness(id, admin.id, "Needs a clearer photo");
  const form = new FormData();
  await attachIdentity(form);
  await replaceIdentity(id, owner, form);
  await expect(approveBusiness(id, admin.id, before.revision)).rejects.toMatchObject({ status: 409 });
  const current = await viewIdentity(id, admin.id);
  expect(current.revision).not.toBe(before.revision);
  await approveBusiness(id, admin.id, current.revision);
  expect(await db.auditLog.count({ where: { businessId: id, action: "identity.viewed" } })).toBe(2);
  await expect(resolveBusinessForRequest(owner)).rejects.toMatchObject({ status: 403 });
});

it("publishes after review and confirms demo bookings without recording payments", async () => {
  vi.stubEnv("QETARO_PAYMENT_MODE", "demo");
  vi.stubEnv("CHAPA_SECRET_KEY", "");
  const { owner, id, name } = await setup("SPA");
  const admin = await db.user.create({ data: {
    fullName: "Test Reviewer", phone: randomUUID().slice(0, 18), passwordHash: "unused", isPlatformAdmin: true,
  } });
  const customer = await db.user.create({ data: {
    fullName: "Test Customer", phone: randomUUID().slice(0, 18), passwordHash: "unused",
  } });
  users.push(admin.id, customer.id);
  expect(await searchBusinesses({ q: name })).toHaveLength(0);
  await expect(simulatePlan(owner, id, 1)).rejects.toThrow();
  const identity = await viewIdentity(id, admin.id);
  await approveBusiness(id, admin.id, identity.revision);
  expect(await searchBusinesses({ q: name })).toHaveLength(1);
  await expect(resolveBusinessForRequest(owner)).resolves.toMatchObject({ businessId: id });
  await expect(simulatePlan(customer.id, id, 1)).rejects.toThrow();
  await simulatePlan(owner, id, 3);
  expect(await db.businessPayment.count({ where: { businessId: id } })).toBe(0);
  const branch = await db.branch.findFirstOrThrow({ where: { businessId: id },
    include: { services: true, employees: true } });
  const serviceId = branch.services[0]!.id;
  const providerId = branch.employees[0]!.id;
  await db.service.update({ where: { id: serviceId }, data: { price: "301.01" } });
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() + 8 - monday.getUTCDay());
  const { slots } = await getProviderAvailability({ providerId, serviceId, dateKey: monday.toISOString().slice(0, 10) });
  const command = { customerId: customer.id, actorUserId: customer.id, source: "ONLINE" as const,
    serviceId, providerId, startsAt: new Date(slots[0]!.startsAt), idempotencyKey: randomUUID(), demoTotal: "301.01" };
  await expect(createAppointment({ ...command, demoTotal: "1" })).rejects.toThrow("price");
  const result = await createAppointment(command);
  expect(result.reference).toBeTruthy();
  expect((await createAppointment(command)).appointmentId).toBe(result.appointmentId);
  expect(await db.appointmentDeposit.count({ where: { customerId: customer.id } })).toBe(0);
  vi.stubEnv("QETARO_PAYMENT_MODE", "live");
  expect(await searchBusinesses({ q: name })).toHaveLength(0);
  await expect(simulatePlan(owner, id, 1)).rejects.toThrow();
});

it("holds a slot, verifies a half deposit once, and keeps payment records through changes", async () => {
  const { id } = await setup("SPA");
  const user = await db.user.create({ data: {
    fullName: "Test customer", phone: randomUUID().slice(0, 18), passwordHash: "unused",
  } });
  users.push(user.id);
  await db.business.update({ where: { id }, data: {
    verificationStatus: "APPROVED", legacyAccess: true, settings: { update: { calendarReviewedAt: new Date() } },
  } });
  const branch = await db.branch.findFirstOrThrow({ where: { businessId: id },
    include: { services: true, employees: true } });
  const serviceId = branch.services[0]!.id;
  const providerId = branch.employees[0]!.id;
  await db.service.update({ where: { id: serviceId }, data: { price: "301.01" } });
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() + 8 - monday.getUTCDay());
  const availability = () => getProviderAvailability({ providerId, serviceId,
    dateKey: monday.toISOString().slice(0, 10) });
  const slots = (await availability()).slots;
  const command = { customerId: user.id, actorUserId: user.id, source: "ONLINE" as const,
    serviceId, providerId, startsAt: new Date(slots[0]!.startsAt), idempotencyKey: randomUUID() };
  vi.stubEnv("CHAPA_SECRET_KEY", "CHASECK_TEST-simulated");
  vi.stubEnv("APP_URL", "http://localhost:3078");
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  const response = (data: object) => Response.json({ status: "success", data });
  mock.mockResolvedValueOnce(response({ checkout_url: "https://checkout.chapa.co/test" }));
  await expect(startDeposit(command, user.phone, "1")).rejects.toThrow();
  await expect(createAppointment(command)).rejects.toThrow("verified deposit");
  const first = await startDeposit(command, user.phone, "301.01", false);
  expect(JSON.parse(mock.mock.calls[0]![1].body).return_url).toContain("return=web");
  expect(await startDeposit(command, user.phone, "301.01")).toEqual(first);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mock.mock.calls[0]![1].body)).toMatchObject({ amount: "150.51" });
  if (!("deposit" in first)) throw new Error("Missing checkout");
  const tx = first.deposit.id;
  expect((await availability()).slots).not.toContainEqual(slots[0]);
  const verified = { reference: randomUUID(), status: "success", tx_ref: tx, currency: "ETB", amount: "150.51" };
  await expect(verifyDeposit(tx, randomUUID())).rejects.toThrow();
  mock.mockResolvedValueOnce(response({ ...verified, amount: 1 }));
  await expect(verifyDeposit(tx)).rejects.toThrow();
  expect(await db.appointment.count({ where: { customerId: user.id } })).toBe(0);
  mock.mockImplementation(async () => response(verified));
  const [a,b] = await Promise.all([verifyDeposit(tx),verifyDeposit(tx,user.id)]);
  expect(a).toMatchObject({ status: "PAID", balance: "150.50" });
  expect(a.reference).toBe(b.reference);
  expect(await db.appointment.count({ where: { customerId: user.id } })).toBe(1);
  const appt = await db.appointment.findFirstOrThrow({ where: { customerId: user.id } });
  const moved = await rescheduleAppointment({ appointmentId: appt.id, startsAt: new Date(slots.at(-1)!.startsAt),
    actorUserId: user.id, asStaff: false });
  await cancelAppointment({ appointmentId: moved.appointmentId, actorUserId: user.id, asStaff: false });
  expect(await verifyDeposit(tx)).toMatchObject({ status: "REVIEW", reference: moved.reference });
  mock.mockResolvedValueOnce(response({ checkout_url: "https://checkout.chapa.co/test" }));
  const late = await startDeposit({ ...command, idempotencyKey: randomUUID() }, user.phone, "301.01");
  if (!("deposit" in late)) throw new Error("Missing checkout");
  await db.appointmentDeposit.update({ where: { id: late.deposit.id }, data: { expiresAt: new Date(0) } });
  mock.mockResolvedValueOnce(response({ ...verified, tx_ref: late.deposit.id, reference: randomUUID() }));
  expect(await verifyDeposit(late.deposit.id)).toMatchObject({ status: "REVIEW" });
  expect((await availability()).slots).toContainEqual(slots[0]);
});

it("keeps home addresses private, isolates favorites and restricts publishing photos", async () => {
  vi.stubEnv("QETARO_PAYMENT_MODE", "demo");
  vi.stubEnv("CHAPA_SECRET_KEY", "");
  const { owner, id, name } = await setup("BARBERSHOP", true);
  const other = await setup("SPA");
  const reviewer = await db.user.create({ data: { fullName: "Reviewer", isPlatformAdmin: true,
    phone: randomUUID().slice(0,18), passwordHash: "unused" } });
  const client = await db.user.create({ data: { fullName: "Client", phone: randomUUID().slice(0,18), passwordHash: "unused" } });
  users.push(reviewer.id,client.id);
  const doc = await viewIdentity(id, reviewer.id);
  expect(doc.tin).toBe("");
  expect(doc.image).toMatch(/^data:image\/jpeg;base64,\/9j/);
  await expect(setFavorite(client.id,{kind:"business",id,saved:true})).rejects.toThrow();
  await approveBusiness(id,reviewer.id,doc.revision);
  const [entry] = await searchBusinesses({q:name,homeVisits:true});
  expect(entry?.homeVisits).toBe(true);
  const profile = await getBusinessProfile(entry!.slug);
  const branch = profile.branches[0]!;
  const providerId = branch.providers[0]!.id;
  const serviceId = branch.services[0]!.id;
  const photos = new FormData();
  photos.set("kind","PORTRAIT");
  photos.set("employeeId",providerId);
  photos.set("photo",new File(["invalid"],"bad.png",{type:"image/png"}));
  await expect(managePhoto(owner,photos)).rejects.toThrow("readable");
  const pixels = await sharp({create:{width:400,height:300,channels:3,background:"#223344"}}).png().toBuffer();
  photos.set("photo",new File([new Uint8Array(pixels)],"test.png",{type:"image/png"}));
  await expect(managePhoto(client.id,photos)).rejects.toThrow();
  await db.business.update({where:{id:other.id},data:{verificationStatus:"APPROVED"}});
  await expect(managePhoto(other.owner,photos)).rejects.toThrow();
  await managePhoto(owner,photos);
  await managePhoto(owner,photos);
  photos.set("kind","WORK");
  await managePhoto(owner,photos);
  const published=await getBusinessProfile(entry!.slug);
  expect(published.gallery).toHaveLength(1);
  expect(published.branches[0]!.providers[0]!.photoId).toBeTruthy();
  const remove = new FormData();
  remove.set("action","remove");
  remove.set("id",published.gallery[0]!.id);
  await expect(managePhoto(other.owner,remove)).rejects.toThrow();
  await managePhoto(owner,remove);
  for(const [kind,target] of [["business",id],["provider",providerId],["service",serviceId]] as const){
    await setFavorite(client.id,{kind,id:target,saved:true});
    await setFavorite(client.id,{kind,id:target,saved:true});
  }
  expect(await favorites(client.id)).toHaveLength(3);
  expect(await favorites(owner)).toHaveLength(0);
  await setFavorite(client.id,{kind:"service",id:serviceId,saved:false});
  expect(await favorites(client.id)).toHaveLength(2);
  const monday=new Date();
  monday.setUTCDate(monday.getUTCDate()+8-monday.getUTCDay());
  const {slots}=await getProviderAvailability({providerId,serviceId,dateKey:monday.toISOString().slice(0,10)});
  const cmd={customerId:client.id,actorUserId:client.id,source:"ONLINE" as const,serviceId,providerId,
    startsAt:new Date(slots[0]!.startsAt),idempotencyKey:randomUUID(),demoTotal:"350"};
  await expect(createAppointment(cmd)).rejects.toThrow("address");
  const visitAddress="Private gate at test road 101";
  const result=await createAppointment({...cmd,visitAddress});
  await rescheduleAppointment({appointmentId:result.appointmentId,startsAt:new Date(slots.at(-1)!.startsAt),actorUserId:client.id,asStaff:false});
  expect((await listCustomerAppointments(client.id)).upcoming[0]?.branch.address).toBe(visitAddress);
  expect(JSON.stringify(await getBusinessProfile(entry!.slug))).not.toContain(visitAddress);
  await db.business.update({where:{id},data:{verificationStatus:"SUSPENDED"}});
  expect(await favorites(client.id)).toHaveLength(0);
});

it("adds a worker with an optional portrait, services and schedule as one operation", async () => {
  vi.stubEnv("QETARO_PAYMENT_MODE", "demo");
  vi.stubEnv("CHAPA_SECRET_KEY", "");
  const { id, owner } = await setup("BARBERSHOP");
  const shop = await db.business.update({ where: { id }, data: { verificationStatus: "APPROVED" } });
  const branch = (await getBusinessProfile(shop.slug)).branches[0]!;
  const details = { displayName: "New Barber", branchId: branch.id,
    serviceIds: [branch.services[0]!.id], schedule: [{ weekday: 1, start: "09:00", end: "14:00" }] };
  const jpeg = await sharp({ create: { width: 800, height: 550, channels: 3, background: "#987654" } })
    .jpeg().toBuffer();
  const portrait = new File([new Uint8Array(jpeg)], "barber.jpg", { type: "image/jpeg" });
  await expect(createProvider(id, details, new File(["invalid"], "bad.jpg"))).rejects.toThrow("readable");
  await expect(createProvider(id, { ...details, schedule: [...details.schedule, ...details.schedule] }, portrait))
    .rejects.toThrow("overlap");
  expect(await listBusinessProviders(id)).toHaveLength(1);
  const worker = await createProvider(id, details, portrait);
  const person = (await listBusinessProviders(id)).find(p => p.id === worker.id)!;
  expect(person.serviceIds).toEqual(details.serviceIds);
  expect(person.schedules).toHaveLength(1);
  expect(person.photoId).toBeTruthy();
  const image = await db.profilePhoto.findUniqueOrThrow({ where: { id: person.photoId! } });
  expect(image.employeeId).toBe(worker.id);
  expect(image.businessId).toBe(id);
  expect(await sharp(image.image).metadata()).toMatchObject({ width: 480, height: 480, format: "jpeg" });
  const publicWorker = async () => (await getBusinessProfile(shop.slug)).branches[0]!.providers.find(p => p.id === worker.id);
  expect((await publicWorker())?.photoId).toBe(person.photoId);
  const change = new FormData();
  change.set("employeeId", worker.id);
  change.set("kind", "PORTRAIT");
  change.set("photo", portrait);
  await managePhoto(owner, change);
  expect((await publicWorker())?.photoId).not.toBe(person.photoId);
  expect(await db.profilePhoto.count({ where: { employeeId: worker.id } })).toBe(1);
  const plain = await createProvider(id, { ...details, displayName: "No portrait" });
  expect((await listBusinessProviders(id)).find(p => p.id === plain.id)?.photoId).toBeNull();
});

import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { applyForBusiness } from "@/modules/onboarding/service";
import { cancelCheckout, startCheckout, verifyCheckout } from "@/modules/billing/chapa";
import { resolveBusinessForRequest } from "@/modules/identity/access";
import { searchBusinesses } from "@/modules/directory/directory.service";
import { manageTicket, queueContext } from "@/modules/queue/service";

const users: string[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  const members = await db.businessMember.findMany({ where: { userId: { in: users } } });
  const ids = members.map((item) => item.businessId);
  await db.businessPayment.deleteMany({ where: { businessId: { in: ids } } });
  await db.auditLog.deleteMany({ where: { businessId: { in: ids } } });
  await db.queueTicket.deleteMany({ where: { businessId: { in: ids } } });
  await db.business.deleteMany({ where: { id: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  users.length = 0;
});

async function setup(category: "SPA" | "CLINIC") {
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

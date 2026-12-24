// Local seeded development server only. Use a dedicated test database.
import { chromium } from "playwright";
import { randomInt } from "node:crypto";
import assert from "node:assert/strict";

const baseURL = process.argv[2] || "http://127.0.0.1:3083";
assert(["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
const browser = await chromium.launch({ channel: "chrome" });
const password = "QetaroDemo!2026";
const phone = "07" + randomInt(10000000, 100000000);
const name = "Demo Visits " + phone.slice(-6);
const page = await browser.newPage({ baseURL, viewport: { width: 1360, height: 900 } });
page.setDefaultTimeout(60000);
const button = (label) => page.getByRole("button", { name: label, exact: true });
const post = (client, path, data) => client.post("/api/v1/" + path, { data });
const admin = page.request;
const provider = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
const mobile = provider.request;
const reason = "Synthetic workspace test";
const manage = async (data) => {
  const r = await post(admin, "admin/manage", { ...data, reason });
  assert.equal(r.status(), 200, await r.text());
  return r.json();
};
try {
  assert.equal((await post(admin, "admin/auth/login", { phone: "0900000001", password })).status(), 200);
  await page.goto("/admin");
  await page.getByText("Platform overview", { exact: true }).waitFor();
  await page.screenshot({ path: ".tools/work-admin.png" });
  await page.goto("/admin/manage/accounts");
  await button("Create account").click();
  const dialog = page.getByRole("dialog");
  for (const [key, value] of Object.entries({ name, phone, password, reason }))
    await dialog.locator('[name="' + key + '"]').fill(value);
  const response = page.waitForResponse((r) => r.url().endsWith("/admin/manage"));
  await button("Confirm").click();
  const user = await (await response).json();
  assert(user.id, JSON.stringify(user));
  console.log("Admin account creation passed");
  await manage({ action: "editUser", id: user.id, name: name + " Owner" });
  await manage({ action: "access", id: user.id, status: "SUSPENDED" });
  assert.equal((await post(mobile, "auth/login", { phone, password })).status(), 409);
  await manage({ action: "access", id: user.id, status: "ACTIVE" });
  assert.equal((await post(mobile, "visits/login", { phone, password })).status(), 403);
  await page.goto("/admin/apply/" + user.id);
  await page.locator('[name="homeVisits"]').check();
  await page.waitForSelector("#address", { state: "detached" });
  for (const [key, value] of Object.entries({
    name,
    area: "Lake area",
    description: "Demo professional travelling for appointments",
    service: "Home haircut",
    provider: "Demo barber",
    price: "300",
  }))
    await page.fill("#" + key, value);
  // A logo stands in for an ID in this isolated test. Never use live data.
  await page.setInputFiles("#idPhoto", "public/terahub-share.png");
  await button("Submit for review").click();
  await Promise.race([
    page.waitForURL("**/admin/verification"),
    page
      .locator('form [role="alert"]')
      .first()
      .waitFor()
      .then(async () => {
        throw Error(await page.locator('form [role="alert"]').first().innerText());
      }),
  ]);
  await page.goto("/admin/manage/listings?q=" + encodeURIComponent(name));
  await page.getByRole("link", { name: "Review", exact: true }).first().click();
  await button("View ID photo and TIN").click();
  await page.getByRole("checkbox").first().check();
  const decision = page.waitForResponse((r) => r.url().includes("/businesses/decision"));
  await button("Approve").click();
  assert.equal((await decision).status(), 200);
  console.log("Home provider application, ID review and approval passed");
  assert.equal((await post(mobile, "customer/login", { phone, password })).status(), 403);
  assert.equal((await post(mobile, "visits/login", { phone, password })).status(), 200);
  assert.equal((await post(mobile, "admin/manage", { action: "logout", id: user.id, reason })).status(), 403);
  assert.equal((await post(mobile, "appointments", {})).status(), 403);
  const before = await (await mobile.get("/api/v1/visits")).json();
  assert.equal(before.day.buffer, 30);
  assert.equal((await post(mobile, "visits", { paused: true, buffer: 45 })).status(), 200);
  await provider.goto("/dashboard");
  await provider.getByText("Bookings paused", { exact: true }).waitFor();
  await provider.screenshot({ path: ".tools/work-provider.png", fullPage: true });
  assert.equal(await provider.locator('a[href="/dashboard/queue"]').count(), 0);
  await provider.getByLabel("Accept new bookings").check();
  await provider.getByRole("button", { name: "Save availability" }).click();
  await provider.getByText("Availability saved").first().waitFor();
  const after = await (await mobile.get("/api/v1/visits")).json();
  assert.equal(after.day.paused, false);
  assert.equal(after.day.buffer, 45);
  const client = await browser.newContext({ baseURL });
  const customer = client.request;
  assert.equal((await post(customer, "customer/login", { phone: "0912000002", password })).status(), 200);
  const catalog = await (
    await customer.get("/api/v1/customer/businesses", { params: { q: name, homeVisits: "true" } })
  ).json();
  const profile = await (
    await customer.get("/api/v1/customer/businesses/" + catalog.businesses[0].slug)
  ).json();
  const branch = profile.branches[0];
  const serviceId = branch.services[0].id;
  const providerId = branch.services[0].providerIds[0];
  let startsAt, date;
  for (let n = 1; n <= 7 && !startsAt; n++) {
    date = new Date(Date.parse(before.day.today) + n * 86400000).toISOString().slice(0, 10);
    const slots = await (
      await customer.get("/api/v1/providers/" + providerId + "/availability", { params: { date, serviceId } })
    ).json();
    startsAt = slots.slots[0]?.startsAt;
  }
  assert(startsAt, "No available visit slot");
  const booked = await post(customer, "appointments", {
    serviceId,
    branchId: branch.id,
    providerId,
    startsAt,
    expectedTotal: "300",
    demoPayment: true,
    idempotencyKey: "visits-test-" + phone,
    visitAddress: "Demo Lake Road, Hawassa",
  });
  assert.equal(booked.status(), 201, await booked.text());
  const day = async () => (await (await mobile.get("/api/v1/visits", { params: { date } })).json()).day;
  const visit = (await day()).visits[0];
  assert.equal(visit.address, "Demo Lake Road, Hawassa");
  await provider.goto("/dashboard?date=" + date);
  await provider.getByText(visit.address).waitFor();
  await provider.screenshot({ path: ".tools/work-day.png", fullPage: true });
  assert.equal((await customer.get("/api/v1/visits")).status(), 403);
  for (const to of ["ARRIVED", "IN_SERVICE", "COMPLETED"]) {
    const response = await post(mobile, "business/appointments/" + visit.id + "/transition", { to });
    assert.equal(response.status(), 200, await response.text());
  }
  const finished = (await day()).visits[0];
  assert.equal(finished.status, "COMPLETED");
  assert.equal(finished.address, null);
  assert.equal(finished.phone, null);
  await client.close();
  console.log("Customer booking, provider itinerary, completion and contact masking passed");
  await manage({ action: "logout", id: user.id });
  assert.equal((await mobile.get("/api/v1/visits")).status(), 401);
  console.log("Mobile provider API, web dashboard, role checks and session revocation passed");
  await page.goto("/admin/manage/listings?q=" + encodeURIComponent(name));
  await button("Add professional").click();
  await dialog.locator('[name="name"]').fill("Demo assistant");
  await dialog.locator('[name="reason"]').fill(reason);
  const personResponse = page.waitForResponse((r) => r.url().endsWith("/admin/manage"));
  await button("Confirm").click();
  const person = await (await personResponse).json();
  assert(person.id);
  await manage({
    action: "professional",
    id: person.id,
    name: "Updated assistant",
    title: "Barber",
    bio: "Demo",
  });
  for (const state of ["activate", "deactivate"])
    await manage({ action: "availability", id: person.id, state });
  await button("Add service").click();
  await dialog.locator('[name="name"]').fill("Beard trim");
  await dialog.locator('[name="price"]').fill("200");
  await dialog.locator('[name="reason"]').fill(reason);
  const created = page.waitForResponse((r) => r.url().endsWith("/admin/manage"));
  await button("Confirm").click();
  const service = await (await created).json();
  assert(service.id);
  await manage({ action: "service", id: service.id, name: "Deluxe trim", price: "270", duration: 25 });
  await manage({ action: "visibility", id: service.id, state: "archive" });
  await page.goto("/admin/manage/services?q=Deluxe%20trim&filter=ARCHIVED");
  await page.getByText("Deluxe trim", { exact: true }).first().waitFor();
  await manage({ action: "visibility", id: service.id, state: "publish" });
  assert.equal(
    (await post(admin, "admin/manage", { action: "deleteService", id: service.id, reason })).status(),
    409,
  );
  await manage({ action: "visibility", id: service.id, state: "archive" });
  await manage({ action: "deleteService", id: service.id });
  for (const route of [
    "queues",
    "professionals",
    "bookings",
    "activity",
    "accounts",
    "listings",
    "services",
  ]) {
    await page.goto("/admin/manage/" + route);
    await page.getByRole("searchbox").waitFor();
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  console.log("Service creation, editing, archiving, restoration and management pages passed");
} finally {
  await browser.close();
}

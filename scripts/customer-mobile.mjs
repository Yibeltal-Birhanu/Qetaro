// Read-only booking checks against the seeded local Qetaro server.
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3078/api/v1/";
const headers = { "content-type": "application/json", "x-qetaro-client": "customer-app" };
async function call(path, body, expected = 200) {
  const response = await fetch(base + path, {
    headers, method: body ? "POST" : "GET", body: JSON.stringify(body),
  });
  assert.equal(response.status, expected, path);
  if (path === "customer/login") {
    const cookie = response.headers.get("set-cookie");
    if (expected === 403) assert.equal(cookie, null);
    else headers.cookie = cookie.split(";")[0];
  }
  return response.json();
}

await call("customer/appointments", undefined, 401);
for (const phone of ["0900000001", "0911000001", "0911000005", "0912000001"]) {
  await call("customer/login", { phone, password: "QetaroDemo!2026" }, phone === "0912000001" ? 200 : 403);
}
try {
  const { user } = await call("customer/session");
  assert.ok(user.phone.endsWith("912000001"));
  const visits = await call("customer/appointments");
  assert.ok(Array.isArray(visits.upcoming) && Array.isArray(visits.past));
  const { businesses } = await call("customer/businesses?category=BARBERSHOP");
  assert.ok(businesses.length && businesses.every(b => b.category === "BARBERSHOP"));
  const { branches } = await call("customer/businesses/" + businesses[0].slug);
  const service = branches[0].services.find(s => s.providerIds.length);
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const result = await call("providers/" + service.providerIds[0] + "/availability?serviceId=" + service.id + "&date=" + date);
  assert.ok(Array.isArray(result.slots));
  console.log("Mobile role, session, appointment list, business, service and availability checks passed.");
} finally {
  await call("auth/logout", {});
}
await call("customer/session", undefined, 401);

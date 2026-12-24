// Run against a seeded local dev server with npm run test:auth -- http://127.0.0.1:3083
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { chromium } from "playwright";

const base = new URL(process.argv[2] ?? "http://localhost:3000");
assert(["localhost", "127.0.0.1"].includes(base.hostname), "Use a local seeded server");
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? "chrome" });
const demo = "QetaroDemo!2026";
const url = (path) => (current) => current.pathname === path;

async function check(width) {
  const context = await browser.newContext({ baseURL: base.origin, viewport: { width, height: 850 } });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const out = page.locator("button:visible").filter({ hasText: "Sign out" }).first();
  const link = (path) => page.locator('a[href="' + path + '"]:visible').first().click();
  async function at(path) {
    await page.waitForURL(url(path));
    await page.locator("h1:visible").first().waitFor();
    assert.equal(new URL(page.url()).pathname, path);
  }
  async function submit(identifier, password = demo) {
    await page.fill("#phone", identifier);
    await page.fill("#password", password);
    await page.click('button[type="submit"]');
  }
  async function logout() {
    await out.click();
    await at("/");
    await page.locator('a[href="/login"]:visible').first().waitFor();
    assert.equal(await out.count(), 0);
  }

  await page.goto("/");
  await link("/login");
  await at("/login");
  await link("/register");
  await at("/register");
  await link("/login");
  await at("/login");
  await submit("0912000001", "IncorrectDemo123");
  await page.getByRole("alert").first().waitFor();
  await submit("sara.tesfaye@example.com");
  await at("/appointments");
  await out.waitFor();
  await page.goBack();
  await at("/");
  await out.waitFor();
  await page.goForward();
  await at("/appointments");
  const profile = "/b/hawassa-family-clinic";
  const customer = await context.newPage();
  await customer.goto(profile);
  await customer.locator('a[href*="/book"]').first().waitFor();
  await customer.goto(profile + "/book");
  await customer.waitForURL(url(profile + "/book"));
  await customer.close();
  await link("/favorites");
  await at("/favorites");
  const other = await context.newPage();
  await other.goto("/appointments");
  await other.getByText(/Signed in as/).waitFor();
  await logout();
  await other.waitForURL(url("/login"));
  await other.close();
  await page.goBack();
  await at("/login");
  assert.equal(new URL(page.url()).searchParams.get("next"), "/appointments");
  assert.equal(await out.count(), 0);
  await page.goForward();
  await at("/");
  console.log(width, "Customer email, failed login, form switching, Back/Forward and cross-tab logout passed");

  await link("/register");
  await at("/register");
  await page.fill("#fullName", "Navigation Customer");
  await submit("07" + randomInt(10000000, 100000000));
  await at("/appointments");
  await page.goBack();
  await at("/");
  await out.waitFor();
  await page.goForward();
  await at("/appointments");
  await page.route("**/api/v1/auth/logout", (route) => route.abort(), { times: 1 });
  await out.click();
  await page.getByText(/Could not confirm sign out/).first().waitFor();
  await logout();
  await link("/login");
  await at("/login");
  await page.getByRole("link", { name: "Find a business" }).click();
  await at("/");
  console.log(width, "Customer registration, Back/Forward, logout retry and form exit passed");

  await page.goto("/favorites");
  await at("/login");
  await submit("0912000001");
  await at("/favorites");
  await logout();
  await page.goto("/business");
  await link("/register?next=/business");
  await at("/register");
  await page.fill("#fullName", "Navigation Test");
  await submit("07" + randomInt(10000000, 100000000));
  await at("/business");
  await page.getByText("Set up your business", { exact: true }).waitFor();
  await logout();
  console.log(width, "Phone login, favorites return and owner registration passed");

  for (const [login, identifier, home, section] of [
    ["/login?next=/appointments", "0911000001", "/dashboard", "/dashboard/services"],
    ["/admin/login", "0900000001", "/admin", "/admin/verification"],
  ]) {
    await page.goto(login);
    await page.locator("#phone").waitFor();
    assert.equal(await out.count(), 0);
    if (home === "/admin") {
      await submit("0912000001");
      await page.locator('form [role="alert"]').waitFor();
      assert.equal(await out.count(), 0);
    }
    await submit(identifier);
    await at(home);
    // A still-authenticated workspace user pressing Back must not become a customer.
    await page.goBack();
    await at(home);
    const preview = await context.newPage();
    await preview.goto(profile);
    await preview.getByText("Listing preview", { exact: true }).waitFor();
    assert.equal(await preview.locator('a[href*="/book"], a[href="/appointments"], a[href="/"]').count(), 0);
    for (const path of ["/appointments", "/favorites", profile + "/book", ...(home === "/admin" ? ["/dashboard"] : [])]) {
      await preview.goto(path);
      await preview.waitForURL(url(home));
    }
    await preview.close();
    for (const path of [
      "appointments", "customer/deposits", "appointments/test/cancel", "appointments/test/reschedule",
      ...(home === "/admin" ? ["business/appointments"] : []),
    ]) {
      const response = await page.request.post("/api/v1/" + path, { data: {} });
      assert.equal(response.status(), 403, path + " must reject the role before processing the body");
    }
    await link(section);
    await at(section);
    await logout();
    await page.goBack();
    await at(home === "/admin" ? "/admin/login" : "/login");
    assert.equal(await out.count(), 0);
    await page.goForward();
    await at("/");
    console.log(width, home, "login, logout and Back/Forward passed");
  }
  await context.close();
}

try {
  for (const width of [1280, 390]) await check(width);
} finally {
  await browser.close();
}

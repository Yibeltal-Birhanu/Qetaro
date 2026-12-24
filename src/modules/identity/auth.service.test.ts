import { describe, expect, it, vi } from "vitest";
import { login, loginInputSchema } from "./auth.service";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  createSessionForUser: vi.fn(),
  listMemberships: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: mocks.findFirst } } }));
vi.mock("@/lib/password", () => ({ verifyPassword: async () => true }));
vi.mock("@/lib/session", () => mocks);
vi.mock("@/modules/identity/access", () => mocks);
vi.mock("@/modules/audit/service", () => ({}));

describe("Sign in", () => {
  const password = "test-password";
  it("requires exactly one valid identifier", () => {
    for (const input of [{}, { email: "bad" }, { phone: "0912345678", email: "a@example.com" }]) {
      expect(loginInputSchema.safeParse({ ...input, password }).success).toBe(false);
    }
  });

  it("issues mobile provider sessions only to home visit owners", async () => {
    const input = { phone: "0912345678", password };
    mocks.createSessionForUser.mockClear();
    mocks.findFirst.mockResolvedValue({ id: "owner", status: "ACTIVE", isPlatformAdmin: false });
    for (const memberships of [[], [{ role: "OWNER", homeVisits: false }], [{ role: "PROVIDER", homeVisits: true }]]) {
      mocks.listMemberships.mockResolvedValue(memberships);
      await expect(login(input, "visits")).rejects.toThrow(/owner account/);
    }
    mocks.listMemberships.mockResolvedValue([{ role: "OWNER", homeVisits: true }]);
    await expect(login(input, "customer")).rejects.toThrow(/customer account/);
    expect(mocks.createSessionForUser).not.toHaveBeenCalled();
    await login(input, "visits");
    expect(mocks.createSessionForUser).toHaveBeenCalledWith("owner");
  });

  it("supports existing phone clients", async () => {
    mocks.findFirst.mockResolvedValue({ id: "customer", status: "ACTIVE" });
    mocks.listMemberships.mockResolvedValue([]);
    await expect(login({ phone: "0912345678", password }, "customer")).resolves.toMatchObject({ home: "/appointments" });
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { phone: "+251912345678" } }));
  });

  it("normalizes emails and checks roles before creating sessions", async () => {
    mocks.createSessionForUser.mockClear();
    const input = loginInputSchema.parse({ email: " Admin@Example.com ", password });
    mocks.findFirst.mockResolvedValue({ id: "admin", status: "ACTIVE", isPlatformAdmin: true });
    await expect(login(input, "customer")).rejects.toThrow(/customer account/);
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "admin@example.com" } }));
    expect(mocks.createSessionForUser).not.toHaveBeenCalled();
    await expect(login(input, "admin")).resolves.toMatchObject({ home: "/admin" });
    mocks.findFirst.mockResolvedValue({ id: "owner", status: "ACTIVE", isPlatformAdmin: false });
    mocks.listMemberships.mockResolvedValue([{}]);
    await expect(login(input, "admin")).rejects.toThrow(/administrator access/);
    await expect(login(input)).resolves.toMatchObject({ home: "/dashboard" });
  });
});

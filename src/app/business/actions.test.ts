import { describe, expect, it, vi } from "vitest";
import { businessAction } from "./actions";
import { applyForBusiness } from "@/modules/onboarding/service";
import { replaceIdentity } from "@/modules/onboarding/identity";
import { listMemberships } from "@/modules/identity/access";
import { validationError } from "@/lib/errors";

vi.mock("@/lib/auth", () => ({ requireUser: async () => ({ id: "owner" }) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/modules/billing/chapa", () => ({}));
vi.mock("@/modules/identity/access", () => ({ listMemberships: vi.fn() }));
vi.mock("@/modules/onboarding/service", () => ({ applyForBusiness: vi.fn() }));
vi.mock("@/modules/onboarding/identity", () => ({ replaceIdentity: vi.fn() }));

describe("business submission result", () => {
  it("returns a normal confirmation after saving an application", async () => {
    vi.mocked(listMemberships).mockResolvedValueOnce([]);
    const data = new FormData();
    data.set("action", "apply");
    await expect(businessAction(data)).resolves.toEqual({ destination: "/business" });
    expect(applyForBusiness).toHaveBeenCalledWith("owner", data);
  });

  it("returns the same confirmation for replacement documents", async () => {
    vi.mocked(listMemberships).mockResolvedValueOnce([{
      role: "OWNER", businessId: "shop", businessName: "Shop", businessSlug: "shop",
      category: "SALON", verificationStatus: "REJECTED", homeVisits: false, legacyAccess: false, enabled: false,
    }]);
    const data = new FormData();
    data.set("action", "identity");
    await expect(businessAction(data)).resolves.toEqual({ destination: "/business" });
    expect(replaceIdentity).toHaveBeenCalledWith("shop", "owner", data);
  });

  it("keeps validation errors on the form", async () => {
    vi.mocked(listMemberships).mockResolvedValueOnce([]);
    vi.mocked(applyForBusiness).mockRejectedValueOnce(validationError("Check the TIN."));
    const data = new FormData();
    data.set("action", "apply");
    await expect(businessAction(data)).resolves.toBe("Check the TIN.");
  });
});

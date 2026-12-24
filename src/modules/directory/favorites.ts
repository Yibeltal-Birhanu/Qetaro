import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { publicAccess } from "@/modules/billing/plans";

export const favoriteInput = z.object({
  kind: z.enum(["business", "service", "provider"]),
  id: z.string().uuid(),
  saved: z.boolean(),
});

export async function setFavorite(userId: string, input: z.infer<typeof favoriteInput>) {
  const { kind, id } = input;
  const target = kind === "business" ? { businessId: id } : kind === "service" ? { serviceId: id } : { employeeId: id };
  if (!input.saved) {
    await db.favorite.deleteMany({ where: { userId, ...target } });
    return;
  }
  const visible = { ...publicAccess(), branches: { some: { isActive: true } } };
  const branch = { isActive: true, business: visible };
  const available = kind === "business" ? await db.business.count({ where: { id, ...visible } })
    : kind === "service" ? await db.service.count({ where: { id, active: true, branch } })
    : await db.employee.count({ where: { id, active: true, branch } });
  if (!available) throw notFound("This listing is no longer available.");
  await db.favorite.createMany({ data: [{ userId, ...target }], skipDuplicates: true });
}

export async function favorites(userId: string) {
  const visible = { ...publicAccess(), branches: { some: { isActive: true } } };
  const branch = { isActive: true, business: visible };
  const business = { select: { name: true, slug: true, id: true, homeVisits: true, category: true } };
  const parent = { select: { business, id: true } };
  const rows = await db.favorite.findMany({
    where: { userId, OR: [
      { business: visible }, { service: { active: true, branch } }, { employee: { active: true, branch } },
    ] },
    orderBy: { createdAt: "desc" },
    select: { business, service: { select: { branch: parent, name: true, id: true } },
      employee: { select: { branch: parent, displayName: true, id: true,
        photos: { where: { kind: "PORTRAIT" }, select: { id: true }, take: 1 } } } },
  });
  return rows.map(({ business, service, employee }) => {
    const branch = (employee ?? service)?.branch;
    const shop = business ?? branch!.business;
    return { kind: business ? "business" : service ? "service" : "provider",
      id: (employee ?? service ?? shop).id, name: employee?.displayName ?? service?.name ?? shop.name,
      photoId: employee?.photos[0]?.id ?? null, business: shop, branchId: branch?.id };
  });
}

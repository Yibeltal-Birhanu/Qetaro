import "server-only";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/lib/db";
import { conflict, validationError, notFound } from "@/lib/errors";
import { requirePrimaryBusiness } from "@/modules/identity/access";

const details = z.object({
  kind: z.enum(["WORK", "SHOP", "PORTRAIT"]),
  employeeId: z.string().uuid().nullable(),
  caption: z.string().trim().max(100),
});

export const visiblePhoto = { OR: [
  { employeeId: null }, { employee: { active: true, branch: { isActive: true } } },
] };
export const photoFields = { id: true, kind: true, employeeId: true, caption: true } as const;

export async function preparePublicPhoto(file: FormDataEntryValue | null, kind: "PORTRAIT" | "WORK" | "SHOP") {
  if (!(file instanceof File) || !file.size || file.size > 3 * 1024 * 1024) throw validationError("Choose a JPEG or PNG up to 3 MB.");
  let image: Buffer;
  try {
    const decoder = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000, failOn: "warning" });
    const { format, width, height } = await decoder.metadata();
    if (!["jpeg", "png"].includes(format) || Math.min(width, height) < 160) throw Error();
    const size = kind === "PORTRAIT" ? 480 : 1280;
    image = await decoder.rotate().resize(size, size, { fit: kind === "PORTRAIT" ? "cover" : "inside",
      withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();
  } catch { throw validationError("Use a readable JPEG or PNG at least 160 pixels on each side."); }
  return new Uint8Array(image);
}

export async function managePhoto(actor: string, form: FormData) {
  const { businessId } = await requirePrimaryBusiness(actor, { manage: true });
  if (form.get("action") === "remove") {
    const id = z.string().uuid().parse(form.get("id"));
    const removed = await db.profilePhoto.deleteMany({ where: { id, businessId } });
    if (!removed.count) throw notFound();
    return;
  }
  const parsed = details.safeParse({ kind: form.get("kind"), employeeId: form.get("employeeId") || null,
    caption: form.get("caption") ?? "" });
  if (!parsed.success) throw validationError("Check the photo details.");
  const { employeeId, kind, caption } = parsed.data;
  if (kind === "PORTRAIT" && !employeeId) throw validationError("Choose a professional for this portrait.");
  if (kind === "SHOP" && employeeId) throw validationError("Choose the whole business for shop photos.");
  const image = await preparePublicPhoto(form.get("photo"), kind);
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM businesses WHERE id = ${businessId}::uuid FOR UPDATE`;
    if (employeeId && !await tx.employee.count({ where: { id: employeeId, active: true,
      branch: { businessId, isActive: true } } })) throw notFound("Professional unavailable.");
    if (kind === "PORTRAIT") await tx.profilePhoto.deleteMany({ where: { kind, businessId, employeeId } });
    else if (await tx.profilePhoto.count({ where: { businessId, kind: { not: "PORTRAIT" } } }) >= 20)
      throw conflict("Remove a gallery photo before adding another. The limit is 20.");
    await tx.profilePhoto.create({ data: { businessId, employeeId, kind, caption, image } });
  });
}

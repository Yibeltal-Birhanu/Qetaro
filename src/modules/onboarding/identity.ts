import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";

function identityKey() {
  const key = Buffer.from(process.env.BUSINESS_ID_KEY ?? "", "base64");
  if (key.length !== 32) throw conflict("Identity verification is unavailable. Contact TeraHub.");
  return key;
}

export async function prepareIdentity(form: FormData, ownerId: string, individual = false) {
  const tin = String(form.get("tin") ?? "").trim();
  if (!(individual && !tin) && !/^\d{10}$/.test(tin)) throw validationError("Enter a 10-digit business TIN.");
  const file = form.get("idPhoto");
  if (!file || typeof file === "string" || !file.size || file.size > 5 * 1024 * 1024) {
    throw validationError("Choose an ID photo up to 5 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const jpeg = file.type === "image/jpeg" && bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
  const png = file.type === "image/png" && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  if (!jpeg && !png) throw validationError("Use a JPEG or PNG photo of the owner’s ID.");
  let image: Buffer;
  try {
    // Decode only raster input, normalize orientation and remove EXIF metadata.
    const decoder = sharp(bytes, { limitInputPixels: 25_000_000, failOn: "warning" });
    const info = await decoder.metadata();
    if ((info.pages ?? 1) > 1 || Math.min(info.width, info.height) < 240) throw new Error();
    image = await decoder.rotate().resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "white" }).jpeg({ quality: 88 }).toBuffer();
  } catch {
    throw validationError("Choose a clear, readable JPEG or PNG, at least 240 pixels on each side and up to 25 megapixels.");
  }
  const revision = randomUUID();
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", identityKey(), nonce);
  cipher.setAAD(Buffer.from(`${ownerId}:${revision}`));
  const encrypted = Buffer.concat([cipher.update(tin.padEnd(10)), cipher.update(image), cipher.final()]);
  return { ownerId, revision, payload: Buffer.concat([nonce, cipher.getAuthTag(), encrypted]) };
}

export async function replaceIdentity(businessId: string, ownerId: string, form: FormData) {
  const profile = await db.business.findUnique({ where: { id: businessId }, select: { homeVisits: true } });
  const document = await prepareIdentity(form, ownerId, profile?.homeVisits);
  await db.$transaction(async (tx) => {
    const changed = await tx.business.updateMany({
      where: {
        id: businessId, members: { some: { userId: ownerId, role: "OWNER", status: "ACTIVE" } },
        OR: [{ verificationStatus: "REJECTED" },
          { verificationStatus: "PENDING_REVIEW", identity: null }],
      },
      data: { verificationStatus: "PENDING_REVIEW", verificationNote: null },
    });
    if (!changed.count) throw conflict("Refresh to see the current review status.");
    await tx.businessIdentity.upsert({
      where: { businessId }, create: { businessId, ...document },
      update: { ...document, uploadedAt: new Date() },
    });
    await recordAudit(tx, { businessId, actorId: ownerId, action: "identity.resubmitted",
      entityType: "business_identity", entityId: document.revision });
  });
}

export async function viewIdentity(businessId: string, actorId: string) {
  const admin = await db.user.findFirst({
    where: { id: actorId, isPlatformAdmin: true, status: "ACTIVE" }, select: { id: true },
  });
  if (!admin) throw forbidden();
  const row = await db.businessIdentity.findUnique({ where: { businessId, business: { verificationStatus: "PENDING_REVIEW" } } });
  if (!row) throw notFound("No ID submitted.");
  const applicant = await db.user.findFirst({
    where: { id: row.ownerId, memberships: { some: { businessId, role: "OWNER", status: "ACTIVE" } } },
    select: { fullName: true },
  });
  if (!applicant) throw notFound("Owner not found.");
  const data = Buffer.from(row.payload);
  const decipher = createDecipheriv("aes-256-gcm", identityKey(), data.subarray(0, 12));
  decipher.setAAD(Buffer.from(`${row.ownerId}:${row.revision}`));
  decipher.setAuthTag(data.subarray(12, 28));
  const plain = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
  await recordAudit(db, { actorId, businessId, action: "identity.viewed",
    entityType: "business_identity", entityId: row.revision });
  return {
    owner: applicant.fullName, revision: row.revision, tin: plain.subarray(0, 10).toString().trim(),
    image: "data:image/jpeg;base64," + plain.subarray(10).toString("base64"),
  };
}

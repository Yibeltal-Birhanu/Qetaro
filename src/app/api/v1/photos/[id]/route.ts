import { z } from "zod";
import { db } from "@/lib/db";
import { publicAccess } from "@/modules/billing/plans";
import { visiblePhoto } from "@/modules/directory/photos";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const photo = await db.profilePhoto.findFirst({
    where: { id: id.data, ...visiblePhoto, business: { ...publicAccess(), branches: { some: { isActive: true } } } },
    select: { image: true },
  });
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.image), { headers: {
    "Content-Type": "image/jpeg", "Cache-Control": "private, no-cache", "X-Content-Type-Options": "nosniff",
  } });
}

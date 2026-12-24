import Image from "next/image";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";
import { requirePrimaryBusiness, canManageBusiness } from "@/modules/identity/access";
import { managePhoto, photoFields } from "@/modules/directory/photos";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/ui/card";

async function save(form: FormData) {
  "use server";
  try {
    await managePhoto((await requireUser()).id, form);
    return { destination: "/dashboard/gallery" };
  } catch (error) { return error instanceof AppError ? error.message : "Could not update your gallery."; }
}

export default async function Gallery() {
  const business = await requirePrimaryBusiness((await requireUser()).id);
  if (!canManageBusiness(business.role)) return <p>Only owners and managers can edit public photos.</p>;
  const { businessId } = business;
  const [people, photos] = await Promise.all([
    db.employee.findMany({ where: { active: true, branch: { businessId, isActive: true } },
      select: { id: true, displayName: true }, orderBy: { displayName: "asc" } }),
    db.profilePhoto.findMany({ where: { businessId }, select: photoFields, orderBy: { createdAt: "desc" } }),
  ]);
  return <>
    <PageHeader title="Photos & portfolio" description="Publish portraits and up to 20 photos of your work and space. Only upload photos you have permission to share. Never upload identity documents here." />
    <section className="my-6 rounded-surface border border-line bg-surface p-5">
      <ActionForm submit={save} action="upload" label="Publish photo">
        <div className="mb-4 grid gap-4 text-sm sm:grid-cols-2 [&_input]:mt-1 [&_input]:block [&_input]:w-full [&_input]:border [&_input]:p-3 [&_select]:mt-1 [&_select]:block [&_select]:w-full [&_select]:border [&_select]:p-3">
          <label>Photo type<select name="kind"><option value="WORK">Work sample</option><option value="SHOP">Shop or studio</option><option value="PORTRAIT">Profile portrait (replaces previous)</option></select></label>
          <label>Professional<select name="employeeId"><option value="">Whole business</option>{people.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}</select></label>
          <label>Photo · JPEG or PNG up to 3 MB<input name="photo" type="file" accept="image/jpeg,image/png" required /></label>
          <label>Caption (optional)<input name="caption" maxLength={100} placeholder="What does this photo show?" /></label>
        </div>
      </ActionForm>
    </section>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{photos.map(p => <article key={p.id} className="space-y-3 rounded-surface border border-line p-3">
      <Image unoptimized src={"/api/v1/photos/" + p.id} width={480} height={320} alt={p.caption || p.kind} className="aspect-[3/2] w-full rounded-control object-cover" />
      <p className="text-sm">{p.kind} · {people.find(x => x.id === p.employeeId)?.displayName ?? business.businessName}</p>
      <p>{p.caption}</p>
      <ActionForm submit={save} action="remove" label="Remove"><input type="hidden" name="id" value={p.id} /></ActionForm>
    </article>)}</div>
  </>;
}

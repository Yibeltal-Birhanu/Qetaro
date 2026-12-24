import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { listMemberships } from "@/modules/identity/access";
import { favorites } from "@/modules/directory/favorites";
import { FavoriteButton } from "@/components/favorite-button";

export default async function FavoritesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/favorites");
  if (user.isPlatformAdmin || (await listMemberships(user.id)).length) redirect("/");
  const saved = await favorites(user.id);
  return <main className="shell py-8">
    <h1 className="display text-3xl">Favorites</h1>
    <p className="my-4 text-ink-soft">Save a business, service or professional from their profile to book again.</p>
    <Link className="font-semibold text-brand" href="/">Explore businesses</Link>
    {["business", "service", "provider"].map((kind, index) => {
      const entries = saved.filter(f => f.kind === kind);
      if (!entries.length) return null;
      return <section key={kind} className="mt-7">
        <h2 className="text-xl font-semibold">{["Businesses", "Services", "Professionals"][index]}</h2>
        {entries.map(item => {
          const base = "/b/" + item.business.slug;
          const url = kind === "business" ? base : base + "/book?" + kind + "=" + item.id + "&branch=" + item.branchId;
          return <div key={item.id} className="flex items-center justify-between gap-4 border-b border-line py-4">
            {item.photoId && <Image unoptimized alt="" src={"/api/v1/photos/" + item.photoId} width={48} height={48} className="size-12 rounded-full object-cover" />}
            <Link href={url} className="flex-1"><strong>{item.name}</strong>
              <p className="text-sm text-ink-soft">{item.business.homeVisits && "Home visits · "}{kind === "business" ? "View profile" : item.business.name + " · Book now"}</p>
            </Link>
            <FavoriteButton kind={kind} name={item.name} id={item.id} initial />
          </div>;
        })}
      </section>;
    })}
  </main>;
}

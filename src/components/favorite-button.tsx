"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { apiPost, ApiRequestError } from "@/lib/client";

export function FavoriteButton({ id, kind, name, initial = false }: {
  id: string; kind: string; name: string; initial?: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await apiPost("/api/v1/customer/favorites", { id, kind, saved: !saved });
      setSaved(!saved);
      router.refresh();
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 401)
        router.push("/login?next=" + encodeURIComponent(location.pathname + location.search));
      else setError(e instanceof Error ? e.message : "Try again.");
    } finally { setPending(false); }
  }
  return <span className="inline-flex flex-col items-start">
    <button type="button" disabled={pending} aria-label={(saved ? "Remove from favorites " : "Add to favorites ") + name}
      aria-pressed={saved} onClick={toggle}
      className="inline-flex min-h-10 items-center gap-2 rounded-full px-2 text-sm font-medium text-brand hover:bg-brand-soft disabled:opacity-60">
      <Heart className="size-5" fill={saved ? "currentColor" : "none"} />{saved ? "Saved" : "Save"}
    </button>
    {error && <span role="alert" className="text-xs text-danger">{error}</span>}
  </span>;
}

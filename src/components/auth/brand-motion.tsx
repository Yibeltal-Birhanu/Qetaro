"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BrandLogo } from "@/components/brand-logo";

export function BrandMotion() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current!;
    const media = window.matchMedia("(min-width: 64rem) and (prefers-reduced-motion: no-preference)");
    function sync() {
      if (media.matches) {
        video.src = "/terahub-brand.mp4";
        void video.play().catch(() => { video.hidden = true; });
      } else {
        video.hidden = true;
        video.pause();
      }
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <aside className="hidden bg-white lg:grid">
      <Link replace href="/" aria-label="TeraHub home" className="relative grid place-items-center overflow-hidden">
        <BrandLogo width={348} />
        <video
          ref={ref}
          hidden
          muted
          playsInline
          aria-hidden="true"
          onPlaying={(event) => { event.currentTarget.hidden = false; }}
          onError={(event) => { event.currentTarget.hidden = true; }}
          className="absolute inset-0 size-full object-contain"
        />
      </Link>
    </aside>
  );
}

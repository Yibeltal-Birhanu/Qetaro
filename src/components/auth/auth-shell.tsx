import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark, BrandWordmark } from "@/components/site-header";
import { LakeScene } from "@/components/hero-scene";

export function AuthShell({ title, description, children }: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(32rem,1fr)]">
      <aside className="relative hidden overflow-hidden bg-[#faf1df] lg:block">
        <Link href="/" className="absolute top-10 left-10 z-10 flex items-center gap-3">
          <BrandMark className="size-9" />
          <BrandWordmark />
        </Link>
        <LakeScene className="absolute bottom-0 left-1/2 w-[145%] max-w-none -translate-x-1/2" />
      </aside>
      <div className="mx-auto flex w-full max-w-[30rem] flex-col px-5 py-6 sm:px-8 sm:py-9">
        <Link href="/" className="flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-brand hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> Find a business
        </Link>
        <div className="my-auto py-7">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <BrandMark className="size-7" />
            <BrandWordmark />
          </div>
          <h1 className="display text-[2rem] sm:text-4xl">{title}</h1>
          <p className="mt-3 mb-7 text-lead text-ink-soft">{description}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

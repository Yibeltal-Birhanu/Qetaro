import Link from "next/link";
import { BrandMark } from "@/components/site-header";
import { SignOutButton } from "@/components/auth/sign-out-button";

export function Workspace({ home, identity, navigation, children }: {
  home: string;
  identity: React.ReactNode;
  navigation: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-dvh content-start lg:content-stretch max-w-[100rem] lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="min-w-0 border-b border-line bg-surface lg:border-r lg:border-b-0">
        <div className="px-4 py-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:py-7">
          <div className="flex items-center justify-between lg:px-2">
            <Link href={home} className="flex items-center gap-2.5 text-xl font-semibold tracking-tight">
              <BrandMark className="size-8" />
              Qetaro
            </Link>
            <SignOutButton className="lg:hidden" />
          </div>
          <div className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-surface bg-sunken px-3 py-2 lg:my-7 lg:block lg:py-4">
            {identity}
          </div>
          {navigation}
          <div className="mt-auto hidden pt-8 lg:block">
            <div className="border-t border-line pt-4">
              <SignOutButton className="w-full justify-start" />
            </div>
          </div>
        </div>
      </aside>
      <div className="min-w-0 px-4 py-6 sm:px-7 lg:py-9 xl:px-10">{children}</div>
    </div>
  );
}

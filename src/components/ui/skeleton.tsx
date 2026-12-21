import { cn } from "@/lib/ui";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-control bg-sunken", className)} />;
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn("h-3.5", index === lines - 1 ? "w-2/5" : index % 2 === 0 ? "w-full" : "w-4/5")}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-surface border border-line bg-surface p-5", className)}>
      <Skeleton className="h-4 w-24" />
      <SkeletonText className="mt-3" lines={2} />
      <Skeleton className="mt-4 h-8 w-32" />
    </div>
  );
}

export function SkeletonRows({ rows = 4, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y divide-line rounded-surface border border-line bg-surface" aria-hidden="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="grid gap-4 px-4 py-3.5 sm:grid-cols-12">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton
              key={colIndex}
              className={cn(
                "h-3.5",
                colIndex === 0 ? "sm:col-span-4" : "sm:col-span-2",
                rowIndex % 2 === 0 ? "" : "opacity-70",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

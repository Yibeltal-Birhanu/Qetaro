export default function Loading() {
  return (
    <div className="shell py-14" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="max-w-xl space-y-3">
        <div className="h-3 w-24 animate-pulse rounded bg-line" />
        <div className="h-10 w-3/4 animate-pulse rounded bg-line" />
        <div className="h-4 w-full animate-pulse rounded bg-line" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-line" />
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-surface border border-line bg-surface"
          />
        ))}
      </div>
    </div>
  );
}

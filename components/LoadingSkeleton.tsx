export function PosterSkeleton() {
  return (
    <div aria-hidden className="w-full">
      <div className="skeleton aspect-[2/3] w-full rounded-[var(--radius-card)]" />
      <div className="skeleton mt-2 h-4 w-4/5 rounded" />
      <div className="skeleton mt-1.5 h-3 w-2/5 rounded" />
    </div>
  );
}

export function RowSkeleton({ count = 7 }: { count?: number }) {
  return (
    <div className="scroll-row auto-cols-[42%] sm:auto-cols-[28%] md:auto-cols-[20%] lg:auto-cols-[15%]" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <PosterSkeleton key={i} />
      ))}
    </div>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <PosterSkeleton key={i} />
      ))}
    </div>
  );
}

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="container-ff py-8" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="skeleton mb-6 h-9 w-56 rounded" />
      <GridSkeleton />
    </div>
  );
}

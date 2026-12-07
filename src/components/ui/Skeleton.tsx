export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[#29231F] bg-[#181513] overflow-hidden animate-pulse"
        >
          <div className="aspect-[4/3] w-full bg-[#29231F]/60" />
          <div className="p-5 space-y-3">
            <div className="h-3 w-28 rounded bg-[#29231F]/80" />
            <div className="h-5 w-3/4 rounded bg-[#29231F]" />
            <div className="h-3.5 w-full rounded bg-[#29231F]/60" />
            <div className="h-9 w-full rounded-lg bg-[#29231F]/70 mt-4" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableRowSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-12 w-full rounded-lg border border-[#29231F] bg-[#181513]"
        />
      ))}
    </div>
  );
}

export function StoryCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="aspect-[16/10] w-full animate-pulse bg-slate-200" />
      <div className="space-y-2.5 p-3.5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
        <div className="flex items-center justify-between">
          <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200/80" />
          <div className="h-3 w-1/4 animate-pulse rounded bg-slate-200/80" />
        </div>
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="relative h-[68vh] min-h-[460px] max-h-[640px] w-full animate-pulse bg-slate-200">
      <div className="mx-auto flex h-full max-w-7xl items-end px-4 pb-14 sm:px-6 lg:px-8">
        <div className="max-w-xl space-y-4">
          <div className="h-6 w-28 rounded-full bg-slate-300" />
          <div className="h-12 w-80 rounded-xl bg-slate-300" />
          <div className="h-4 w-96 rounded bg-slate-300/80" />
          <div className="flex gap-3 pt-2">
            <div className="h-11 w-36 rounded-xl bg-slate-300" />
            <div className="h-11 w-32 rounded-xl bg-slate-300/70" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function StoryGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <StoryCardSkeleton key={idx} />
      ))}
    </div>
  );
}

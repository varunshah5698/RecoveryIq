export default function AppLoading() {
  return (
    <div className="animate-pulse">
      <div className="mb-5 space-y-2">
        <div className="skeleton h-2.5 w-40 rounded" />
        <div className="skeleton h-8 w-72 rounded-lg" />
        <div className="skeleton h-3 w-full max-w-xl rounded" />
        <div className="flex gap-2 pt-1">
          <div className="skeleton h-6 w-24 rounded-full" />
          <div className="skeleton h-6 w-28 rounded-full" />
          <div className="skeleton h-6 w-32 rounded-full" />
        </div>
      </div>

      <div className="skeleton mb-4 h-9 w-full rounded-lg" />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="skeleton h-[320px] rounded-2xl" />
        <div className="skeleton h-[320px] rounded-2xl" />
      </div>

      <div className="skeleton mt-3 h-11 rounded-2xl" />

      <div className="mt-6 space-y-3">
        <div className="skeleton h-3 w-32 rounded" />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="skeleton h-[280px] rounded-2xl md:col-span-2" />
          <div className="skeleton h-[280px] rounded-2xl" />
          <div className="skeleton h-[240px] rounded-2xl md:col-span-2" />
          <div className="skeleton h-[240px] rounded-2xl" />
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="skeleton h-3 w-36 rounded" />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="skeleton h-[260px] rounded-2xl" />
          <div className="skeleton h-[260px] rounded-2xl md:col-span-2" />
          <div className="skeleton h-[300px] rounded-2xl md:col-span-2" />
          <div className="skeleton h-[300px] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

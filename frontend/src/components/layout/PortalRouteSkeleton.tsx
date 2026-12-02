export default function PortalRouteSkeleton() {
  return (
    <div className="min-h-[60vh] p-6 space-y-6 animate-pulse" aria-busy="true" aria-label="Loading portal content">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg bg-slate-200/80" />
          <div className="h-4 w-80 rounded bg-slate-200/60" />
        </div>
        <div className="h-10 w-36 rounded-xl bg-slate-200/70" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-28 rounded-2xl border border-slate-200/70 bg-white p-5 space-y-3">
            <div className="h-3.5 w-24 rounded bg-slate-200/70" />
            <div className="h-7 w-16 rounded bg-slate-200/90" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-slate-200/70 bg-white p-6 space-y-4">
        <div className="h-5 w-44 rounded bg-slate-200/80" />
        <div className="space-y-3">
          <div className="h-10 w-full rounded-xl bg-slate-100" />
          <div className="h-10 w-full rounded-xl bg-slate-100" />
          <div className="h-10 w-5/6 rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

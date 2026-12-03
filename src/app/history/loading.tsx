export default function HistoryLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-32 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-72 rounded-lg bg-slate-200/80 dark:bg-slate-800/70" />
        </div>
        <div className="h-8 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <div className="h-8 w-14 rounded-full bg-slate-200 dark:bg-slate-800" />
          <div className="h-8 w-16 rounded-full bg-slate-200 dark:bg-slate-800" />
          <div className="h-8 w-20 rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-9 w-64 rounded-full bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="rounded-3xl border border-[#D8E1EC] bg-white p-6 space-y-4 dark:border-[#1E2D47] dark:bg-[#111B2E]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
        ))}
      </div>
    </div>
  );
}

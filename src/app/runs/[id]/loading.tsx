export default function RunDetailLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-800" />
          <div className="h-6 w-48 rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-7 w-32 rounded-full bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="h-12 rounded-2xl border border-[#D8E1EC] bg-white dark:border-[#1E2D47] dark:bg-[#111B2E]" />

      <div className="h-28 rounded-3xl border border-[#D8E1EC] bg-white dark:border-[#1E2D47] dark:bg-[#111B2E]" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 h-96 rounded-3xl border border-[#D8E1EC] bg-white dark:border-[#1E2D47] dark:bg-[#111B2E]" />
        <div className="lg:col-span-5 h-96 rounded-3xl border border-[#D8E1EC] bg-white dark:border-[#1E2D47] dark:bg-[#111B2E]" />
      </div>
    </div>
  );
}

"use client";

export function SearchSkeleton() {
  return (
    <section aria-label="AI 사규 검색 중" className="space-y-6 animate-pulse">
      <div className="rounded-2xl bg-blue-50/60 border border-blue-200/70 p-5 flex items-start gap-3.5">
        <div className="w-8 h-8 rounded-xl bg-blue-200/80 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="h-3.5 w-36 bg-blue-200/80 rounded-md" />
          <div className="h-3.5 w-full bg-blue-100 rounded-md" />
          <div className="h-3.5 w-4/5 bg-blue-100 rounded-md" />
        </div>
      </div>

      <div className="rounded-3xl bg-white border border-slate-200/90 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-3 w-28 bg-blue-100 rounded" />
            <div className="h-5 w-72 bg-slate-200 rounded" />
          </div>
          <div className="h-7 w-28 bg-slate-100 rounded-lg" />
        </div>
        <div className="space-y-2.5 pt-2">
          <div className="h-10 w-full bg-slate-100 rounded-xl" />
          <div className="h-12 w-full bg-slate-50 rounded-xl" />
          <div className="h-12 w-full bg-slate-50 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-6 w-24 bg-slate-100 rounded-lg" />
              <div className="h-4 w-20 bg-slate-100 rounded" />
            </div>
            <div className="h-5 w-48 bg-slate-200 rounded" />
            <div className="h-24 w-full bg-slate-50 rounded-xl" />
          </div>
        ))}
      </div>
    </section>
  );
}

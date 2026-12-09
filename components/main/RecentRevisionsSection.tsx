"use client";

import { useMemo } from "react";
import { History, Calendar, ArrowRight, Landmark, FileCheck2 } from "lucide-react";
import { getAllRegulations } from "@/lib/ai";

interface RecentRevisionsSectionProps {
  onViewHistory: () => void;
  onStartDraftFromArticle: (regId: string, articleId: string) => void;
}

export function RecentRevisionsSection({
  onViewHistory,
  onStartDraftFromArticle,
}: RecentRevisionsSectionProps) {
  const recentEntries = useMemo(() => {
    const regs = getAllRegulations();
    const flattened = regs.flatMap((reg) =>
      reg.history.map((h) => ({
        regId: reg.id,
        regName: reg.name,
        category: reg.category,
        firstArticleId: h.snapshots[0]?.articleId ?? reg.articles[0]?.id ?? "",
        ...h,
      }))
    );
    flattened.sort((a, b) => b.date.localeCompare(a.date));
    return flattened.slice(0, 4);
  }, []);

  return (
    <section className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-7 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0 mt-0.5">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base sm:text-[17px] font-bold text-slate-900">
              최근 개정 사규 현황
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              최근에 개정된 사규 내역입니다. 개정 전후 비교나 후속 개정을 바로 진행할 수 있습니다.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewHistory}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
        >
          전체 개정 히스토리 보기
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {recentEntries.map((entry) => (
          <div
            key={entry.id}
            className="rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4 hover:border-blue-300 hover:bg-white transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-bold text-slate-800">
                    {entry.regName}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[11px] font-semibold">
                    {entry.revisionNumber}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  <Calendar className="w-3.5 h-3.5" />
                  {entry.date}
                </span>
              </div>

              <h4 className="text-[14px] font-bold text-slate-900 mt-2.5">{entry.summary}</h4>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                {entry.reason}
              </p>
            </div>

            <div className="mt-3.5 pt-3 border-t border-slate-200/60 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>{entry.department}</span>
                <span>·</span>
                {entry.boardApproved ? (
                  <span className="inline-flex items-center gap-1 text-[#1E3A8A] font-semibold">
                    <Landmark className="w-3 h-3" />
                    이사회 의결
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <FileCheck2 className="w-3 h-3" />
                    내부 결재
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onStartDraftFromArticle(entry.regId, entry.firstArticleId)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                개정안 작성
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

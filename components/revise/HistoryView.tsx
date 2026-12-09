"use client";

import { useMemo, useState } from "react";
import { Calendar, GitCompare, Building, Landmark, FileCheck2 } from "lucide-react";
import { getAllRegulations } from "@/lib/ai";
import { computeArticleDiff } from "@/lib/diff";

export function HistoryView() {
  const regulations = getAllRegulations();
  const [selectedRegId, setSelectedRegId] = useState(regulations[0].id);

  const currentReg = useMemo(
    () => regulations.find((r) => r.id === selectedRegId) ?? regulations[0],
    [regulations, selectedRegId]
  );

  const [selectedHistoryId, setSelectedHistoryId] = useState(
    currentReg.history[0]?.id ?? ""
  );

  const activeHistory = useMemo(() => {
    return (
      currentReg.history.find((h) => h.id === selectedHistoryId) ??
      currentReg.history[0]
    );
  }, [currentReg, selectedHistoryId]);

  const handleSelectReg = (regId: string) => {
    setSelectedRegId(regId);
    const nextReg = regulations.find((r) => r.id === regId);
    setSelectedHistoryId(nextReg?.history[0]?.id ?? "");
  };

  return (
    <div className="max-w-[1380px] mx-auto space-y-6">
      {/* Top Selector Bar */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">사규 개정 히스토리</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            과거 개정 이력을 클릭하면 당시 조문과 현행 조문의 변경점을 나란히 비교할 수 있습니다.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            조회할 사규 선택
          </label>
          <select
            value={currentReg.id}
            onChange={(e) => handleSelectReg(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1D4ED8] focus:bg-white cursor-pointer"
          >
            {regulations.map((reg) => (
              <option key={reg.id} value={reg.id}>
                {reg.name} (이력 {reg.history.length}건)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Left Vertical Timeline + Right Diff Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Vertical Timeline */}
        <section className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              {currentReg.name} 연혁 타임라인
            </h3>
            <span className="text-xs text-slate-400">제정 {currentReg.enactedDate}</span>
          </div>

          <div className="mt-5 relative space-y-4">
            <div className="absolute left-[11px] top-3 bottom-3 w-0.5 bg-slate-200" />

            {currentReg.history.map((entry) => {
              const isSelected = activeHistory?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedHistoryId(entry.id)}
                  className={`relative w-full text-left pl-8 pr-4 py-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-blue-50/70 border-[#1D4ED8]/50 shadow-xs"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60"
                  }`}
                >
                  <span
                    className={`absolute left-[6px] top-5 w-3 h-3 rounded-full ring-4 ring-white ${
                      isSelected ? "bg-[#1D4ED8]" : "bg-slate-300"
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {entry.date}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      {entry.type}
                    </span>
                  </div>
                  <div className="text-[13.5px] font-bold text-slate-900 mt-1.5">
                    {entry.revisionNumber}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{entry.summary}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Building className="w-3 h-3" />
                      {entry.department}
                    </span>
                    {entry.boardApproved ? (
                      <span className="inline-flex items-center gap-1 text-[#1E3A8A] font-medium">
                        <Landmark className="w-3 h-3" />
                        이사회 의결
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <FileCheck2 className="w-3 h-3" />
                        내부 결재
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Past vs Current Side-by-Side Diff */}
        <section className="lg:col-span-8 space-y-4">
          {activeHistory ? (
            <>
              <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GitCompare className="w-4 h-4 text-[#1D4ED8]" />
                    <h3 className="text-base font-bold text-slate-900">
                      {activeHistory.date} ({activeHistory.revisionNumber}) 개정 전후 비교
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="diff-removed text-[11px]">과거 문구(삭제)</span>
                    <span className="diff-added text-[11px]">현행 문구(추가)</span>
                  </div>
                </div>
                <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">주요 개정 사유:</strong> {activeHistory.reason}
                </div>
              </div>

              {activeHistory.snapshots.map((snap) => {
                const currentArticle = currentReg.articles.find(
                  (a) => a.id === snap.articleId
                );
                const currentContent = currentArticle?.content ?? snap.pastContent;
                const diff = computeArticleDiff(snap.pastContent, currentContent);

                return (
                  <div
                    key={snap.articleId}
                    className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden"
                  >
                    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        {snap.articleNumber} ({snap.articleTitle})
                      </span>
                      <span className="text-xs text-slate-500">
                        당시 버전 ({activeHistory.date} 이전) vs 현행
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                      {/* Past Version */}
                      <div className="p-5">
                        <div className="text-xs font-bold text-slate-500 mb-2">
                          당시 조문 (개정 전)
                        </div>
                        <div className="text-[13.5px] text-slate-600 whitespace-pre-line leading-7">
                          {snap.pastContent}
                        </div>
                      </div>

                      {/* Current Version with Diff Highlight */}
                      <div className="p-5 bg-blue-50/15">
                        <div className="text-xs font-bold text-[#1D4ED8] mb-2">
                          현행 조문 (변경점 하이라이트)
                        </div>
                        <div className="text-[13.5px] text-slate-900 whitespace-pre-wrap leading-7">
                          {diff.tokens.map((token, idx) => {
                            if (token.added) {
                              return (
                                <span key={idx} className="diff-added">
                                  {token.value}
                                </span>
                              );
                            }
                            if (token.removed) {
                              return (
                                <span key={idx} className="diff-removed">
                                  {token.value}
                                </span>
                              );
                            }
                            return <span key={idx}>{token.value}</span>;
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-400">
              표시할 개정 이력이 없습니다.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

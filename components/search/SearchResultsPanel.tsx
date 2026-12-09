"use client";

import { Sparkles, ArrowRight, FileText, Scale, Building2 } from "lucide-react";
import type { SearchResult } from "@/lib/types";

interface SearchResultsPanelProps {
  result: SearchResult;
  onDraftClick: (regId: string, articleId: string) => void;
}

export function SearchResultsPanel({ result, onDraftClick }: SearchResultsPanelProps) {
  return (
    <section className="space-y-6 animate-in fade-in duration-200">
      {/* AI Answer Summary Banner */}
      <div className="rounded-2xl bg-blue-50/70 border border-blue-200/80 p-5 flex items-start gap-3.5">
        <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 mt-0.5">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-[#1D4ED8]">AI 사규 분석 요약</span>
            {result.mode === "gemini-rag" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                ● Gemini RAG ({result.model ?? "gemini-2.5-flash"})
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-[11px] font-semibold"
                title={result.fallbackMessage}
              >
                ● 로컬 샘플 폴백 모드
              </span>
            )}
          </div>
          <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
            {result.answerSummary}
          </p>

          {result.sources && result.sources.length > 0 && (
            <div className="mt-3 pt-3 border-t border-blue-200/60 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">근거 출처:</span>
              {result.sources.map((src, idx) => (
                <span
                  key={`${src.organization}-${src.regulationName}-${src.articleRef}-${idx}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200/80 text-[11.5px] font-medium text-slate-700"
                >
                  <span className="font-semibold text-[#1D4ED8]">{src.organization}</span>
                  <span>·</span>
                  <span>{src.regulationName}</span>
                  <span className="text-slate-500">{src.articleRef}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Agency Comparison Table */}
      {result.comparison && (
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                <Scale className="w-4 h-4" />
                타기관 비교 분석표
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">
                {result.comparison.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{result.comparison.subtitle}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium self-start">
              <Building2 className="w-3.5 h-3.5" />
              3개 기관 기준 비교
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-5 w-[20%]">항목</th>
                  <th className="py-3.5 px-5 w-[21%] text-[#1D4ED8] bg-blue-50/40">우리 회사</th>
                  <th className="py-3.5 px-5 w-[21%]">모회사(공사)</th>
                  <th className="py-3.5 px-5 w-[22%]">공무원 기준</th>
                  <th className="py-3.5 px-5 w-[16%]">근거 조항</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13.5px]">
                {result.comparison.rows.map((row) => (
                  <tr key={row.item} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-5 font-semibold text-slate-800">{row.item}</td>
                    <td className="py-4 px-5 font-semibold text-slate-900 bg-blue-50/20">
                      {row.ourCompany}
                    </td>
                    <td className="py-4 px-5 text-slate-700">{row.parentCompany}</td>
                    <td className="py-4 px-5 text-slate-600">{row.civilServant}</td>
                    <td className="py-4 px-5">
                      <button
                        type="button"
                        onClick={() => onDraftClick(row.regId, row.articleId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        {row.basis}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Grounded Regulation Article Cards */}
      {result.articleHits.length > 0 && (
        <div className="space-y-3.5">
          <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2 px-1">
            <FileText className="w-4 h-4 text-[#1D4ED8]" />
            관련 현행 근거 조문 ({result.articleHits.length}건)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.articleHits.map(({ regulation, article, matchedTerms }) => (
              <div
                key={`${regulation.id}-${article.id}`}
                className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col justify-between hover:border-blue-300 hover:shadow-sm transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">
                      {regulation.name}
                    </span>
                    <span className="text-xs text-slate-400">소관: {regulation.department}</span>
                  </div>
                  <h4 className="text-[15px] font-bold text-slate-900 mt-3">
                    {article.number} ({article.title})
                  </h4>
                  <p className="text-[13px] text-slate-600 mt-2.5 whitespace-pre-line leading-relaxed bg-slate-50/80 rounded-xl p-3.5 border border-slate-100">
                    {article.content}
                  </p>
                  {matchedTerms.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {matchedTerms.map((term) => (
                        <span
                          key={term}
                          className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[11px] font-medium"
                        >
                          #{term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11.5px] text-slate-400">
                    {article.crossReferences?.length
                      ? `연계 조문 ${article.crossReferences.length}건 자동 감지됨`
                      : "단독 개정 가능 조문"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDraftClick(regulation.id, article.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E3A8A] cursor-pointer"
                  >
                    이 조문 개정하기
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary Bottom CTA Banner */}
      {result.suggestedAction && (
        <div className="rounded-2xl bg-slate-900 text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
          <div>
            <div className="text-xs font-medium text-blue-300">다음 단계로 바로 이어가기</div>
            <div className="text-[15px] font-bold mt-0.5">
              검색한 조문을 신구대조표 편집기에 자동으로 불러올까요?
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onDraftClick(result.suggestedAction!.regId, result.suggestedAction!.articleId)
            }
            className="px-5 py-3 rounded-xl bg-[#1D4ED8] hover:bg-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
          >
            이 규정으로 바로 개정안 만들기
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}

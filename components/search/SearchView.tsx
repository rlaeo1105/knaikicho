"use client";

import { useState, useEffect } from "react";
import { Search, Sparkles, ArrowRight, Loader2, BookMarked } from "lucide-react";
import { RECOMMENDED_QUERIES, getAllRegulations, searchRegulationsAI } from "@/lib/ai";
import { SearchSkeleton } from "@/components/search/SearchSkeleton";
import { SearchResultsPanel } from "@/components/search/SearchResultsPanel";
import type { PracticeModeState, SearchResult } from "@/lib/types";

interface SearchViewProps {
  onStartDraftFromArticle: (regId: string, articleId: string) => void;
  practiceMode: PracticeModeState;
  onAdvancePracticeStep: (step: 1 | 2 | 3) => void;
  initialQuery?: string;
  showQuickOverview?: boolean;
}

export function SearchView({
  onStartDraftFromArticle,
  practiceMode,
  onAdvancePracticeStep,
  initialQuery,
  showQuickOverview = true,
}: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const regulations = getAllRegulations();

  const runSearch = async (targetQuery: string) => {
    const trimmed = targetQuery.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setLoading(true);
    try {
      const res = await searchRegulationsAI(trimmed);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (practiceMode.active && practiceMode.step === 1 && !result) {
      runSearch("국내 출장비 지급 기준 알려줘");
    }
  }, [practiceMode.active, practiceMode.step, result]);

  const handleDraftClick = (regId: string, articleId: string) => {
    if (practiceMode.active && practiceMode.step === 1) {
      onAdvancePracticeStep(2);
    }
    onStartDraftFromArticle(regId, articleId);
  };

  return (
    <div className="max-w-[1380px] mx-auto space-y-8">
      {/* Hero Search Card */}
      <section className="rounded-3xl bg-white border border-slate-200/80 shadow-sm px-6 py-9 sm:px-10 sm:py-11">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#1D4ED8] text-xs font-semibold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            AI 기반 사규 검색 · 타기관 비교
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            찾고 싶은 사규나 타기관 비교를 자연어로 물어보세요
          </h2>
          <p className="text-sm sm:text-[15px] text-slate-500 mt-2.5">
            정확한 조문 번호를 몰라도 괜찮습니다. 검색 결과에서 바로 신구대조표 작성을 시작할 수 있습니다.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query);
            }}
            className="mt-7 relative"
          >
            <div className="relative flex items-center bg-slate-50 border-2 border-slate-200 rounded-2xl focus-within:border-[#1D4ED8] focus-within:bg-white focus-within:shadow-lg focus-within:shadow-blue-600/10 transition-all">
              <Search className="w-5 h-5 text-slate-400 ml-5 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="예: 우리 회사·공사·공무원 복리후생 비교표 만들어줘"
                className="w-full py-4 px-3.5 bg-transparent text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="mr-2.5 px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-50 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    검색 중
                  </>
                ) : (
                  "AI 검색"
                )}
              </button>
            </div>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-medium text-slate-400 mr-1">추천 질문</span>
            {RECOMMENDED_QUERIES.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => runSearch(chip)}
                className="px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs sm:text-[13px] font-medium text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-blue-50/50 transition-all cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading && <SearchSkeleton />}

      {!loading && result && (
        <SearchResultsPanel result={result} onDraftClick={handleDraftClick} />
      )}

      {showQuickOverview && !loading && !result && (
        <section className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[#1D4ED8]" />
              등록된 주요 사규 ({regulations.length}종) — 클릭하여 바로 개정안 작성
            </h3>
            <span className="text-xs text-slate-400">공공기관 표준 사규 샘플</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {regulations.map((reg) => (
              <div
                key={reg.id}
                className="rounded-2xl bg-white border border-slate-200/80 p-5 hover:border-blue-300 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[11px] font-semibold">
                      {reg.category}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      최근 개정 {reg.lastRevisedDate}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900 mt-3">{reg.name}</h4>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{reg.summary}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11.5px] text-slate-400">
                    주요 조문 {reg.articles.length}개 · {reg.department}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDraftClick(reg.id, reg.articles[0].id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    개정 작성
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Search, X, Lightbulb } from "lucide-react";
import glossaryData from "@/data/glossary.json";
import type { GlossaryItem } from "@/lib/types";

interface GlossaryDrawerProps {
  open: boolean;
  onClose: () => void;
}

const ALL_TERMS = glossaryData as GlossaryItem[];
const CATEGORIES = ["전체", "개정 방식", "조문 체계", "신구대조표 표기", "개정 절차"] as const;

export function GlossaryDrawer({ open, onClose }: GlossaryDrawerProps) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>("전체");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_TERMS.filter((item) => {
      const catMatch = selectedCategory === "전체" || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.shortDefinition.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [query, selectedCategory]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="사규 용어 사전">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1D4ED8] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">사규 실무 용어 사전</h2>
              <p className="text-xs text-slate-500">초보 실무자가 자주 헷갈리는 핵심 용어 {ALL_TERMS.length}종</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="용어 사전 닫기"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Category Filter */}
        <div className="px-6 py-4 border-b border-slate-100 space-y-3 bg-slate-50/70">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="예: 부칙, 일부개정, 부패영향평가, 가지번호..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1D4ED8]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-[#1D4ED8]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Terms List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3.5">
          {filteredTerms.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              검색어와 일치하는 용어가 없습니다.
            </div>
          ) : (
            filteredTerms.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 hover:border-blue-200 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[14.5px] font-bold text-slate-900">{item.term}</h3>
                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                    {item.category}
                  </span>
                </div>
                <p className="text-[13px] font-medium text-[#1D4ED8] mt-1.5 leading-relaxed">
                  {item.shortDefinition}
                </p>
                <p className="text-[12.5px] text-slate-600 mt-2 leading-relaxed">{item.detail}</p>

                <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">쉬운 실무 예시</div>
                  <p className="text-[12px] text-slate-700 whitespace-pre-line leading-relaxed">
                    {item.example}
                  </p>
                </div>

                {item.tip && (
                  <div className="mt-2.5 flex items-start gap-1.5 text-[12px] text-amber-800 bg-amber-50/70 border border-amber-200/60 rounded-lg px-3 py-2">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                    <span>{item.tip}</span>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

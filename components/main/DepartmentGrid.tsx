"use client";

import { useState } from "react";
import { Building2, Lightbulb, ArrowRight, FileText } from "lucide-react";
import { getAllRegulations } from "@/lib/ai";

export interface DepartmentSlot {
  name: string;
  count: number;
  sampleRegIds: string[];
}

export const OFFICIAL_DEPARTMENTS: DepartmentSlot[] = [
  { name: "기획조정처", count: 14, sampleRegIds: ["reg-travel", "reg-contract"] },
  { name: "인재경영처", count: 23, sampleRegIds: ["reg-welfare", "reg-employment", "reg-hr"] },
  { name: "경영정보처", count: 16, sampleRegIds: ["reg-contract"] },
  { name: "감사실", count: 9, sampleRegIds: ["reg-contract", "reg-hr"] },
  { name: "안전보건처", count: 1, sampleRegIds: ["reg-employment"] },
  { name: "주차사업처", count: 1, sampleRegIds: ["reg-travel"] },
  { name: "여객사업처", count: 1, sampleRegIds: ["reg-travel"] },
  { name: "AI디지털혁신처", count: 2, sampleRegIds: ["reg-hr"] },
  { name: "ESG경영처", count: 2, sampleRegIds: ["reg-welfare"] },
];

interface DepartmentGridProps {
  onSelectArticleForDraft: (regId: string, articleId: string) => void;
}

export function DepartmentGrid({ onSelectArticleForDraft }: DepartmentGridProps) {
  const [selectedDept, setSelectedDept] = useState<string>("기획조정처");
  const allRegs = getAllRegulations();

  const activeSlot =
    OFFICIAL_DEPARTMENTS.find((d) => d.name === selectedDept) ?? OFFICIAL_DEPARTMENTS[0];

  const matchedRegs = allRegs.filter((r) => activeSlot.sampleRegIds.includes(r.id));

  return (
    <section className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-7 space-y-5">
      {/* Header matching uploaded design */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base sm:text-[17px] font-bold text-slate-900">
              2026. 4월 공식 9개 운용부서별 사규 배정 현황
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              부서 카드를 클릭하면 해당 소관 사규 전체 목록을 확인하고 바로 개정 작업으로 이동할 수 있습니다.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-500 self-start sm:self-auto shrink-0">
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
          카드를 클릭하여 부서별 사규 목록 확인
        </span>
      </div>

      {/* 3x3 Department Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {OFFICIAL_DEPARTMENTS.map((dept) => {
          const isSelected = selectedDept === dept.name;
          return (
            <button
              key={dept.name}
              type="button"
              onClick={() => setSelectedDept(dept.name)}
              className={`text-left rounded-2xl px-4 py-4 border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                isSelected
                  ? "bg-blue-50/35 border-[#1D4ED8] shadow-[0_0_0_1px_rgba(29,78,216,0.18)]"
                  : "bg-white border-slate-200/90 hover:border-blue-300 hover:bg-slate-50/50"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14.5px] font-bold text-slate-900 truncate">
                    {dept.name}
                  </span>
                  {isSelected && (
                    <span className="px-2 py-0.5 rounded-full bg-[#1D4ED8] text-white text-[10px] font-bold shrink-0">
                      선택됨
                    </span>
                  )}
                </div>
                <div className="text-[11.5px] text-slate-400 mt-1">
                  운용부서 (클릭하여 규정 보기)
                </div>
              </div>

              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                  isSelected
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-blue-50 text-[#1D4ED8]"
                }`}
              >
                {dept.count}개
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Department Regulations Preview */}
      <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs sm:text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#1D4ED8]" />
            <span>{activeSlot.name}</span>
            <span className="text-slate-400 font-normal">
              (총 {activeSlot.count}개 배정 · 주요 샘플 {matchedRegs.length}종)
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            추후 69종 실제 사규 데이터 연동 시 전체 목록이 표시됩니다
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {matchedRegs.map((reg) => (
            <div
              key={reg.id}
              className="rounded-xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between hover:border-blue-300 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-[#1D4ED8] text-[11px] font-semibold">
                    {reg.category}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    개정 {reg.lastRevisedDate}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 mt-2">{reg.name}</div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  {reg.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectArticleForDraft(reg.id, reg.articles[0].id)}
                className="mt-3 pt-2.5 border-t border-slate-100 inline-flex items-center justify-between text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                <span>신구대조표 바로 작성</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

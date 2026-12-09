"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  Square,
  AlertOctagon,
  Landmark,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import {
  DIAGNOSTIC_CHECKLIST,
  evaluateProcedure,
  type DiagnosticItemId,
} from "@/lib/procedure";
import type { PracticeModeState } from "@/lib/types";

interface ProcedureViewProps {
  practiceMode: PracticeModeState;
  onStartPractice: () => void;
  onFinishPractice: () => void;
}

export function ProcedureView({
  practiceMode,
  onStartPractice,
  onFinishPractice,
}: ProcedureViewProps) {
  const [selected, setSelected] = useState<DiagnosticItemId[]>([
    "budget_impact",
    "compensation_welfare",
  ]);

  useEffect(() => {
    if (practiceMode.active && practiceMode.step === 3) {
      setSelected(["budget_impact", "compensation_welfare"]);
    }
  }, [practiceMode.active, practiceMode.step]);

  const toggleItem = (id: DiagnosticItemId) => {
    setSelected((prev) => {
      if (id === "minor_wording") {
        // 단순 자구 수정은 단독 선택으로 동작
        return prev.includes("minor_wording") ? [] : ["minor_wording"];
      }
      const withoutMinor = prev.filter((item) => item !== "minor_wording");
      if (withoutMinor.includes(id)) {
        return withoutMinor.filter((item) => item !== id);
      }
      return [...withoutMinor, id];
    });
  };

  const evaluation = useMemo(() => evaluateProcedure(selected), [selected]);

  const applyQuickPreset = (preset: DiagnosticItemId[]) => {
    setSelected(preset);
  };

  return (
    <div className="max-w-[1380px] mx-auto space-y-6">
      {/* Header Summary */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            사규개정 절차 자가진단 & 예행연습
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            개정 성격을 체크하면 부패영향평가·이사회 상정 여부와 단계별 일정을 규칙 기반으로 즉시 판정합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">빠른 시나리오:</span>
          <button
            type="button"
            onClick={() => applyQuickPreset(["discretion_contract_hiring", "budget_impact"])}
            className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100/70 transition-colors cursor-pointer"
          >
            채용·계약 + 예산
          </button>
          <button
            type="button"
            onClick={() => applyQuickPreset(["budget_impact", "compensation_welfare"])}
            className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-semibold hover:bg-blue-100/70 transition-colors cursor-pointer"
          >
            복리후생·여비 인상
          </button>
          <button
            type="button"
            onClick={() => applyQuickPreset(["minor_wording"])}
            className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100/70 transition-colors cursor-pointer"
          >
            단순 자구 수정
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Self-Diagnosis Checklist */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                1. 개정 성격 자가진단 체크리스트
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">해당하는 항목을 모두 선택하세요.</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="text-xs text-slate-400 hover:text-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              초기화
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {DIAGNOSTIC_CHECKLIST.map((item) => {
              const checked = selected.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`w-full text-left rounded-xl p-3.5 border transition-all flex items-start gap-3 cursor-pointer ${
                    checked
                      ? item.id === "minor_wording"
                        ? "bg-emerald-50/70 border-emerald-300 shadow-xs"
                        : "bg-blue-50/60 border-[#1D4ED8]/50 shadow-xs"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60"
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {checked ? (
                      <CheckSquare
                        className={`w-5 h-5 ${
                          item.id === "minor_wording" ? "text-emerald-600" : "text-[#1D4ED8]"
                        }`}
                      />
                    ) : (
                      <Square className="w-5 h-5 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold text-slate-900">{item.label}</div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {item.description}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">{item.examples}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Real-Time Procedure Alerts + Dynamic Roadmap */}
        <div className="lg:col-span-7 space-y-5">
          {/* Top Right: Rule-Based Alert Cards */}
          <section className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  2. 실시간 필수 절차 판정 결과 (Rule-based)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{evaluation.summaryText}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                {evaluation.estimatedDays}
              </span>
            </div>

            {evaluation.alerts.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 py-8 px-4 text-center text-sm text-slate-500">
                좌측 체크리스트에서 개정 성격을 1개 이상 선택하면 필수 절차가 여기에 표시됩니다.
              </div>
            ) : (
              <div className="space-y-3">
                {evaluation.alerts.map((alert) => {
                  const styleMap = {
                    danger: {
                      wrapper: "bg-red-50/90 border-red-300 text-red-950",
                      badge: "bg-red-600 text-white",
                      sub: "text-red-700",
                      Icon: AlertOctagon,
                    },
                    navy: {
                      wrapper: "bg-[#EFF6FF] border-[#1E3A8A]/40 text-slate-900",
                      badge: "bg-[#1E3A8A] text-white",
                      sub: "text-[#1E3A8A]",
                      Icon: Landmark,
                    },
                    amber: {
                      wrapper: "bg-amber-50/90 border-amber-300 text-amber-950",
                      badge: "bg-amber-600 text-white",
                      sub: "text-amber-800",
                      Icon: Users,
                    },
                    success: {
                      wrapper: "bg-emerald-50/90 border-emerald-300 text-emerald-950",
                      badge: "bg-emerald-600 text-white",
                      sub: "text-emerald-700",
                      Icon: CheckCircle2,
                    },
                  }[alert.severity];

                  const Icon = styleMap.Icon;

                  return (
                    <div
                      key={alert.id}
                      className={`rounded-2xl border p-4 ${styleMap.wrapper}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon className={`w-5 h-5 ${styleMap.sub}`} />
                          <span className="text-[15px] font-bold">{alert.title}</span>
                          <span className={`text-xs font-semibold ${styleMap.sub}`}>
                            · {alert.subtitle}
                          </span>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${styleMap.badge}`}>
                          {alert.leadTime}
                        </span>
                      </div>
                      <p className="text-[13px] mt-2 leading-relaxed opacity-90">
                        {alert.guidance}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bottom Right: Dynamic Step-by-Step Roadmap */}
          <section className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
              3. 맞춤형 단계별 개정 절차 로드맵 ({evaluation.roadmap.length}단계)
            </h3>

            <ol className="mt-4 space-y-3">
              {evaluation.roadmap.map((step, idx) => {
                const dotColor =
                  step.highlight === "danger"
                    ? "bg-red-600 text-white"
                    : step.highlight === "navy"
                      ? "bg-[#1E3A8A] text-white"
                      : step.highlight === "amber"
                        ? "bg-amber-500 text-white"
                        : "bg-[#1D4ED8] text-white";

                return (
                  <li key={`${step.stepNumber}-${step.title}`} className="relative flex gap-3.5">
                    {idx < evaluation.roadmap.length - 1 && (
                      <div className="absolute left-3.5 top-8 bottom-[-14px] w-0.5 bg-slate-200" />
                    )}
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 z-10 ${dotColor}`}
                    >
                      {step.stepNumber}
                    </div>
                    <div className="flex-1 rounded-xl bg-slate-50/80 border border-slate-200/70 px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13.5px] font-bold text-slate-900">{step.title}</span>
                        <span className="text-[11.5px] font-semibold text-slate-500">
                          {step.owner} · {step.duration}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>

      {/* Bottom Separate Section: Safe Practice Mode */}
      <section className="rounded-3xl bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] text-white p-6 sm:p-7 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-blue-100 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            초보 실무자 안심 튜토리얼
          </div>
          <h3 className="text-lg sm:text-xl font-bold">
            실제 사규를 건드리지 않고 3단계(검색 → 신구대조표 → 절차확인)를 연습해 보세요
          </h3>
          <p className="text-xs sm:text-sm text-blue-100/90 max-w-2xl">
            샘플 규정(여비규정 제12조 국내 출장비)을 바탕으로 검색부터 신구대조표 작성, 이사회 상정 여부 진단까지 가이드 배너를 따라 2분 만에 체험할 수 있습니다.
          </p>
        </div>

        <div className="shrink-0">
          {practiceMode.active ? (
            <button
              type="button"
              onClick={onFinishPractice}
              className="px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              모의 개정 연습 완료하기
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartPractice}
              className="px-5 py-3 rounded-xl bg-white hover:bg-blue-50 text-[#1E3A8A] text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <PlayCircle className="w-4 h-4" />
              모의 개정 연습 모드 시작
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

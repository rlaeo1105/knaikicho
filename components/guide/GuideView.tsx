"use client";

import {
  Search,
  FileDiff,
  ClipboardCheck,
  BookOpen,
  PlayCircle,
  ArrowRight,
  Sparkles,
} from "lucide-react";

interface GuideViewProps {
  onStartPractice: () => void;
  onOpenGlossary: () => void;
  onGoToSearch: () => void;
  onGoToDraft: () => void;
}

export function GuideView({
  onStartPractice,
  onOpenGlossary,
  onGoToSearch,
  onGoToDraft,
}: GuideViewProps) {
  return (
    <div className="max-w-[1380px] mx-auto space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-[#1D4ED8] text-xs font-semibold mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          Zero-Learning 사용 안내
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          처음 사규를 개정하시나요? 딱 3단계만 따라오세요
        </h2>
        <p className="text-sm text-slate-500 mt-1.5">
          별도 매뉴얼을 읽지 않아도 검색부터 신구대조표 작성, 부패영향평가·이사회 확인까지 한 번에 끝낼 수 있습니다.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-sm">
                1
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3 flex items-center gap-1.5">
                <Search className="w-4 h-4 text-[#1D4ED8]" />
                사규검색
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                자연어로 현행 규정과 타기관 비교표를 찾고, 운용부서별 사규 목록에서 개정할 조문을 고릅니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToSearch}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              사규검색 바로가기 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-sm">
                2
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3 flex items-center gap-1.5">
                <FileDiff className="w-4 h-4 text-[#1D4ED8]" />
                신구대조표 작성
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                개정안을 고치면 취소선·밑줄이 실시간 생성되고, HWP/Word 표 복사 및 통합 Word 파일로 바로 출력됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToDraft}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              신구대조표 작성하기 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-sm">
                3
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-3 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[#1D4ED8]" />
                절차 확인
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                체크리스트만 선택하면 부패영향평가 대상 여부와 이사회 상정 일정을 자동으로 판정해 드립니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGlossary}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              사규 용어 사전 보기 <BookOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Practice Mode Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] text-white p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
        <div>
          <h3 className="text-lg font-bold">실제 사규를 건드리지 않고 먼저 연습해 볼까요?</h3>
          <p className="text-xs sm:text-sm text-blue-100 mt-1">
            모의 개정 연습 모드를 켜면 샘플 규정(여비규정)으로 3단계를 순서대로 체험할 수 있습니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartPractice}
          className="px-5 py-3 rounded-xl bg-white text-[#1E3A8A] hover:bg-blue-50 text-sm font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <PlayCircle className="w-4 h-4" />
          모의 개정 연습 시작
        </button>
      </div>
    </div>
  );
}

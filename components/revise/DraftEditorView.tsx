"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Copy,
  Check,
  Table2,
  RotateCcw,
  Wand2,
  ArrowRight,
  ExternalLink,
  Download,
  Sparkles,
  Loader2,
} from "lucide-react";
import { getAllRegulations, getArticleById } from "@/lib/ai";
import {
  buildShinguTableHtml,
  computeArticleDiff,
  copyRichTableToClipboard,
  generateAutoReason,
} from "@/lib/diff";
import { downloadIntegratedWordDocx } from "@/lib/docxExport";
import { CrossReferenceModal } from "@/components/revise/CrossReferenceModal";
import { ShinguOutputPanel } from "@/components/revise/ShinguOutputPanel";
import type { CrossReference, PracticeModeState } from "@/lib/types";

interface DraftEditorViewProps {
  selectedRegId: string;
  selectedArticleId: string;
  onSelectRegAndArticle: (regId: string, articleId: string) => void;
  practiceMode: PracticeModeState;
  onAdvancePracticeStep: (step: 1 | 2 | 3) => void;
  onGoToProcedure: () => void;
}

const SAMPLE_EDITS: Record<string, string> = {
  "travel-12":
    "① 국내 출장자에게는 다음 각 호의 기준에 따라 일비, 숙박비 및 식비를 지급한다.\n  1. 일비: 1일당 30,000원 (법인차량 이용 시 2분의 1 감액)\n  2. 숙박비: 실비 지급하되 1박당 서울특별시 120,000원, 광역시 90,000원, 그 밖의 지역 80,000원을 상한으로 한다.\n  3. 식비: 1일당 30,000원\n② 철도·항공·고속버스 운임은 실비로 지급하며, KTX 등 고속철도는 일반실 기준을 적용한다.",
  "welfare-10":
    "① 회사는 임직원 본인 또는 가족의 경조사가 발생한 경우 별표 1의 기준에 따라 경조금을 지급한다.\n② 본인 결혼의 경우 100만원, 자녀 출산의 경우 첫째 100만원, 둘째 200만원, 셋째 이상 300만원을 지급한다.\n③ 본인 및 배우자의 부모 사망 시 50만원을 지급하며, 조화 1개를 별도로 지원한다.",
  "welfare-14":
    "① 회사는 정규직 및 무기계약직 임직원에게 예산의 범위 내에서 연간 140만원(1,400포인트)을 기본 배정한다.\n② 근속연수 1년당 2만원(최대 30만원) 및 부양가족 1인당 15만원(배우자 25만원)을 가산 배정한다.\n③ 미사용 포인트는 당해 연도 12월 20일을 기준으로 자동 소멸하며, 다음 연도로 이월되지 아니한다.",
  "emp-34":
    "① 직원은 당해 연도에 사용하지 아니한 잔여 연차유급휴가 중 10일 이내의 일수를 최대 7년간 저축하여 장기휴가로 사용할 수 있다.\n② 저축된 연차휴가는 본인 또는 가족의 질병 치료, 자기계발, 장기 리프레시 휴가 등의 목적으로 1회 최소 2일 이상 연속하여 사용하여야 한다.\n③ 저축 기간(7년)이 만료된 미사용 저축연차는 소멸하며, 별도의 금전 보상을 하지 아니한다.",
};

export function DraftEditorView({
  selectedRegId,
  selectedArticleId,
  onSelectRegAndArticle,
  practiceMode,
  onAdvancePracticeStep,
  onGoToProcedure,
}: DraftEditorViewProps) {
  const regulations = getAllRegulations();
  const { regulation, article } = getArticleById(selectedRegId, selectedArticleId);

  const currentReg = regulation ?? regulations[0];
  const currentArticle = article ?? currentReg.articles[0];

  const [revisedText, setRevisedText] = useState(currentArticle.content);
  const [customReason, setCustomReason] = useState("");
  const [reasonEditedManually, setReasonEditedManually] = useState(false);
  const [bottomTab, setBottomTab] = useState<"shingu" | "fulltext">("shingu");
  const [activeCrossRef, setActiveCrossRef] = useState<CrossReference | null>(null);
  const [copiedType, setCopiedType] = useState<"table" | "full" | "docx" | null>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [loadingAiReason, setLoadingAiReason] = useState(false);
  const [aiReasonApplied, setAiReasonApplied] = useState(false);

  useEffect(() => {
    setRevisedText(currentArticle.content);
    setReasonEditedManually(false);
    setCustomReason("");
    setAiReasonApplied(false);
  }, [currentArticle.id, currentArticle.content]);

  useEffect(() => {
    if (!activeCrossRef) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveCrossRef(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCrossRef]);

  const diffResult = useMemo(
    () => computeArticleDiff(currentArticle.content, revisedText),
    [currentArticle.content, revisedText]
  );

  const autoReason = useMemo(
    () => generateAutoReason(currentArticle.number, currentArticle.title, diffResult),
    [currentArticle.number, currentArticle.title, diffResult]
  );

  const displayedReason = reasonEditedManually ? customReason : autoReason;

  const fullRevisedText = useMemo(
    () =>
      `[${currentReg.name} 일부개정안 전문]\n\n${currentArticle.number}(${currentArticle.title})\n${revisedText}\n\n부칙 <제000호, 2026. 00. 00.>\n이 규정은 공포한 날부터 시행한다.`,
    [currentReg.name, currentArticle.number, currentArticle.title, revisedText]
  );

  const handleRecommendAiReason = async () => {
    if (!diffResult.hasChanges) return;
    setLoadingAiReason(true);
    setAiReasonApplied(false);
    try {
      const res = await fetch("/api/reason", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          regulationName: currentReg.name,
          articleNumber: currentArticle.number,
          articleTitle: currentArticle.title,
          originalText: currentArticle.content,
          revisedText,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reason?: string };
        if (data.reason) {
          setReasonEditedManually(true);
          setCustomReason(data.reason);
          setAiReasonApplied(true);
          setBottomTab("shingu");
        }
      }
    } catch {
      setReasonEditedManually(true);
      setCustomReason(autoReason);
    } finally {
      setLoadingAiReason(false);
    }
  };

  const handleDownloadWordDocx = async () => {
    setDownloadingDocx(true);
    try {
      await downloadIntegratedWordDocx({
        regulationName: currentReg.name,
        articleNumber: currentArticle.number,
        articleTitle: currentArticle.title,
        originalText: currentArticle.content,
        revisedText,
        diffTokens: diffResult.tokens,
        reason: displayedReason,
      });
      setCopiedType("docx");
      setTimeout(() => setCopiedType(null), 2400);
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handleCopyShinguTable = async () => {
    const html = buildShinguTableHtml({
      regulationName: currentReg.name,
      articleNumber: currentArticle.number,
      articleTitle: currentArticle.title,
      originalText: currentArticle.content,
      diffTokens: diffResult.tokens,
      reason: displayedReason,
    });
    const plain = `[${currentReg.name}] 신·구조문대비표\n\n[현행]\n${currentArticle.number}(${currentArticle.title})\n${currentArticle.content}\n\n[개정안]\n${currentArticle.number}(${currentArticle.title})\n${revisedText}\n\n[개정사유]\n${displayedReason}`;
    const ok = await copyRichTableToClipboard(html, plain);
    if (ok) {
      setCopiedType("table");
      setTimeout(() => setCopiedType(null), 2200);
    }
  };

  const handleCopyFullText = async () => {
    try {
      await navigator.clipboard.writeText(fullRevisedText);
      setCopiedType("full");
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      // ignore
    }
  };

  const handleApplySampleEdit = () => {
    const preset = SAMPLE_EDITS[currentArticle.id];
    setRevisedText(
      preset ?? `${currentArticle.content}\n④ 그 밖에 세부 시행에 필요한 사항은 사장이 따로 정한다.`
    );
    setReasonEditedManually(false);
  };

  return (
    <div className="max-w-[1380px] mx-auto space-y-5">
      {/* Top Bar: Selectors + Export Buttons */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="flex-1 max-w-xs">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">사규 선택</label>
            <select
              value={currentReg.id}
              onChange={(e) => {
                const target = regulations.find((r) => r.id === e.target.value) ?? regulations[0];
                onSelectRegAndArticle(target.id, target.articles[0].id);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1D4ED8] focus:bg-white cursor-pointer"
            >
              {regulations.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.name} ({reg.category})
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 max-w-md">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">조문 선택</label>
            <select
              value={currentArticle.id}
              onChange={(e) => onSelectRegAndArticle(currentReg.id, e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1D4ED8] focus:bg-white cursor-pointer"
            >
              {currentReg.articles.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.number} ({art.title})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyShinguTable}
            className="px-3.5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            {copiedType === "table" ? <Check className="w-4 h-4" /> : <Table2 className="w-4 h-4" />}
            {copiedType === "table" ? "HWP/Word 표 복사 완료!" : "표 서식 유지 복사 (HWP/Word)"}
          </button>

          <button
            type="button"
            onClick={handleDownloadWordDocx}
            disabled={downloadingDocx}
            className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            {downloadingDocx ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : copiedType === "docx" ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {downloadingDocx
              ? "Word 생성 중..."
              : copiedType === "docx"
                ? "Word 다운로드 완료!"
                : "신구대조표+전문 통합 Word 다운로드"}
          </button>

          <button
            type="button"
            onClick={handleCopyFullText}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:text-[#1D4ED8] text-slate-700 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiedType === "full" ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            {copiedType === "full" ? "개정 전문 복사 완료!" : "개정 전문 복사"}
          </button>
        </div>
      </div>

      {/* Cross-Reference Badges */}
      {currentArticle.crossReferences && currentArticle.crossReferences.length > 0 && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              연계 조문 자동 감지
            </span>
            {currentArticle.crossReferences.map((ref) => (
              <button
                key={`${ref.targetRegId}-${ref.targetArticleNumber}`}
                type="button"
                onClick={() => setActiveCrossRef(ref)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100/70 transition-colors cursor-pointer"
              >
                ⚠️ 연계 확인 필요: {ref.targetRegName} {ref.targetArticleNumber} ({ref.targetArticleTitle})
                <ExternalLink className="w-3 h-3 text-amber-700" />
              </button>
            ))}
          </div>
          <span className="text-[11.5px] text-amber-700">
            배지를 클릭하면 인용 중인 타 사규 조문을 미리볼 수 있습니다.
          </span>
        </div>
      )}

      {/* 2-Column Split Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-700">현행 조문 (읽기 전용)</span>
              <span className="ml-2 text-xs text-slate-400">
                {currentReg.name} {currentArticle.number}
              </span>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-200/70 text-slate-600 font-medium">
              원본 고정
            </span>
          </div>
          <div className="p-5 flex-1">
            <div className="text-sm font-bold text-slate-900 mb-2">
              {currentArticle.number}({currentArticle.title})
            </div>
            <div className="text-[14px] text-slate-600 whitespace-pre-line leading-7 select-text">
              {currentArticle.content}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border-2 border-blue-200/80 overflow-hidden flex flex-col shadow-xs">
          <div className="px-5 py-3 border-b border-blue-100 bg-blue-50/40 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#1D4ED8]">개정안 입력 (실시간 편집)</span>
              {diffResult.hasChanges && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-100 text-[#1D4ED8] font-semibold">
                  추가 {diffResult.addedCount} · 삭제 {diffResult.removedCount}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleRecommendAiReason}
                disabled={loadingAiReason || !diffResult.hasChanges}
                className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 text-[11.5px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {loadingAiReason ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {loadingAiReason ? "생성 중..." : "AI 개정사유 추천"}
              </button>
              <button
                type="button"
                onClick={handleApplySampleEdit}
                className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11.5px] font-semibold text-[#1D4ED8] hover:bg-blue-50 inline-flex items-center gap-1 cursor-pointer"
              >
                <Wand2 className="w-3 h-3" />
                예시 개정안 넣기
              </button>
              <button
                type="button"
                onClick={() => {
                  setRevisedText(currentArticle.content);
                  setReasonEditedManually(false);
                  setCustomReason("");
                }}
                disabled={!diffResult.hasChanges}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11.5px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                원복
              </button>
            </div>
          </div>
          <div className="p-4 flex-1 flex flex-col">
            <div className="text-sm font-bold text-slate-900 mb-2 px-1">
              {currentArticle.number}({currentArticle.title})
            </div>
            <textarea
              value={revisedText}
              onChange={(e) => setRevisedText(e.target.value)}
              rows={7}
              aria-label="개정안 입력"
              className="w-full flex-1 p-3 rounded-xl bg-slate-50/60 border border-slate-200 text-[14px] text-slate-900 leading-7 focus:outline-none focus:bg-white focus:border-[#1D4ED8] resize-y"
            />
          </div>
        </div>
      </div>

      {/* Bottom Output Panel */}
      <ShinguOutputPanel
        bottomTab={bottomTab}
        onChangeTab={setBottomTab}
        articleNumber={currentArticle.number}
        articleTitle={currentArticle.title}
        originalContent={currentArticle.content}
        diffResult={diffResult}
        displayedReason={displayedReason}
        aiReasonApplied={aiReasonApplied}
        onChangeReason={(val) => {
          setReasonEditedManually(true);
          setCustomReason(val);
        }}
        fullRevisedText={fullRevisedText}
      />

      {/* Next-Step Handoff */}
      <div className="rounded-2xl bg-white border border-slate-200/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          개정안 초안이 완성되었나요? 이제{" "}
          <strong className="text-slate-900">부패영향평가·이사회 상정 여부</strong>를 10초 만에 진단해 보세요.
        </div>
        <button
          type="button"
          onClick={() => {
            if (practiceMode.active && practiceMode.step === 2) {
              onAdvancePracticeStep(3);
            }
            onGoToProcedure();
          }}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          개정 절차 자가진단 하러가기
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <CrossReferenceModal crossRef={activeCrossRef} onClose={() => setActiveCrossRef(null)} />
    </div>
  );
}

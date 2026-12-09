"use client";

import { FileText, Table2 } from "lucide-react";
import type { ArticleDiffSummary } from "@/lib/diff";

interface ShinguOutputPanelProps {
  bottomTab: "shingu" | "fulltext";
  onChangeTab: (tab: "shingu" | "fulltext") => void;
  articleNumber: string;
  articleTitle: string;
  originalContent: string;
  diffResult: ArticleDiffSummary;
  displayedReason: string;
  aiReasonApplied: boolean;
  onChangeReason: (value: string) => void;
  fullRevisedText: string;
}

export function ShinguOutputPanel({
  bottomTab,
  onChangeTab,
  articleNumber,
  articleTitle,
  originalContent,
  diffResult,
  displayedReason,
  aiReasonApplied,
  onChangeReason,
  fullRevisedText,
}: ShinguOutputPanelProps) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
      <div className="px-5 pt-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeTab("shingu")}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              bottomTab === "shingu"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Table2 className="w-4 h-4" />
            신구대조표 (실시간 Diff)
          </button>
          <button
            type="button"
            onClick={() => onChangeTab("fulltext")}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              bottomTab === "fulltext"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <FileText className="w-4 h-4" />
            개정 전문
          </button>
        </div>

        <div className="pb-2 flex items-center gap-3 text-xs text-slate-500">
          <span className="diff-removed text-[11px]">삭제 문구</span>
          <span className="diff-added text-[11px]">추가 문구</span>
        </div>
      </div>

      {bottomTab === "shingu" ? (
        <div className="p-5 overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-left text-[13.5px]">
            <thead>
              <tr className="bg-slate-100/90 text-slate-700 font-bold text-center">
                <th className="border border-slate-300 py-3 px-4 w-[36%]">현 행</th>
                <th className="border border-slate-300 py-3 px-4 w-[40%]">개 정 안</th>
                <th className="border border-slate-300 py-3 px-4 w-[24%]">개정사유</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 p-4 align-top leading-7 whitespace-pre-line text-slate-700">
                  <div className="font-bold text-slate-900 mb-1.5">
                    {articleNumber}({articleTitle})
                  </div>
                  {originalContent}
                </td>
                <td className="border border-slate-300 p-4 align-top leading-7 whitespace-pre-wrap text-slate-900">
                  <div className="font-bold text-slate-900 mb-1.5">
                    {articleNumber}({articleTitle})
                  </div>
                  {diffResult.tokens.map((token, idx) => {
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
                </td>
                <td className="border border-slate-300 p-3 align-top bg-slate-50/40">
                  <textarea
                    value={displayedReason}
                    onChange={(e) => onChangeReason(e.target.value)}
                    rows={5}
                    aria-label="개정사유"
                    className="w-full p-2.5 rounded-lg bg-white border border-slate-200 text-[13px] text-slate-800 leading-relaxed focus:outline-none focus:border-[#1D4ED8] resize-y"
                  />
                  <div className="mt-1.5 text-[11px] text-slate-400">
                    {aiReasonApplied
                      ? "✨ 공문서 스타일 AI 개정사유가 적용되었습니다."
                      : "변경점을 자동 요약했습니다. 자유롭게 다듬어 사용하세요."}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-6">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 font-normal text-[14px] text-slate-800 whitespace-pre-line leading-7">
            {fullRevisedText}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { AlertTriangle, X } from "lucide-react";
import type { CrossReference } from "@/lib/types";

interface CrossReferenceModalProps {
  crossRef: CrossReference | null;
  onClose: () => void;
}

export function CrossReferenceModal({ crossRef, onClose }: CrossReferenceModalProps) {
  if (!crossRef) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="연계 조문 미리보기"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
      >
        <div className="px-6 py-4 bg-amber-50 border-b border-amber-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <div>
              <div className="text-xs font-semibold text-amber-800">연계 조문 미리보기</div>
              <h3 className="text-base font-bold text-slate-900">
                {crossRef.targetRegName} {crossRef.targetArticleNumber} (
                {crossRef.targetArticleTitle})
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="모달 닫기"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="rounded-xl bg-blue-50/70 border border-blue-200/70 px-4 py-3 text-xs text-blue-900 leading-relaxed">
            <strong>연계 사유:</strong> {crossRef.relationNote}
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-line leading-7">
            {crossRef.excerpt}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              확인했습니다
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

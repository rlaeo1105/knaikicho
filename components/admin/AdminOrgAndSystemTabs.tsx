"use client";

import { Database, Sparkles, FileSpreadsheet } from "lucide-react";
import { getAllRegulations } from "@/lib/ai";

export function AdminOrgTab({
  orgName,
  onChangeOrgName,
}: {
  orgName: string;
  onChangeOrgName: (v: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
        <label className="block text-xs font-bold text-slate-700">
          기관명 (타 기관 배포 시 변경)
        </label>
        <input
          type="text"
          value={orgName}
          onChange={(e) => onChangeOrgName(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
        />
        <p className="text-[11.5px] text-slate-500">
          기관 프로필을 등록하면 상단 헤더·비교표·출력 문서 제목에 해당 기관명이 자동 반영됩니다.
        </p>
      </div>

      <div className="rounded-2xl border border-blue-200/70 bg-blue-50/50 p-4 text-xs text-slate-700 leading-relaxed">
        <strong className="text-[#1D4ED8]">실무자 개인 작업공간(추후 확장):</strong> 공식 사규 외에 실무자가 개인적으로 외부 규정을 올려 비교할 수 있도록, 향후 사용자 ID 로그인 기반의 개인 비교 작업공간과 연동될 예정입니다.
      </div>
    </div>
  );
}

export function AdminSystemTab({ uploadedCount }: { uploadedCount: number }) {
  const existingRegs = getAllRegulations();

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-slate-200 p-4 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">AI 검색 (Gemini RAG)</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
              .env.local 설정 연동
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            업로드된 사규 및 알리오 공시 데이터가 모두 AI 검색 컨텍스트에 자동 포함됩니다.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 p-4 flex items-start gap-3">
        <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">사규 데이터 소스</span>
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] text-[11px] font-semibold">
              내장 {existingRegs.length}종 + 추가 {uploadedCount}건
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            기존 「사규통합 (1)」의 69종 실제 사규 데이터 및 HWPX 생성 기능을 연결할 수 있습니다.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 p-4 flex items-start gap-3">
        <Database className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">원격 MySQL DB 연동</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px] font-semibold">
              미연결 (로컬 JSON)
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            향후 사내 서버 이전 시 원격 MySQL DB(regulation_db) 연결 설정이 이 영역에 배치됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}

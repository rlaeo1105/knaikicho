"use client";

import { useState } from "react";
import {
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Download,
  ExternalLink,
} from "lucide-react";
import type { UploadedSummary } from "@/components/admin/AdminUploadTab";
import { AlioAutoSyncPanel } from "@/components/admin/AlioAutoSyncPanel";
import { AlioDirectUrlForm } from "@/components/admin/AlioDirectUrlForm";

export interface AlioPresetSummary {
  agencyId: string;
  agencyName: string;
  category: string;
  regulationName: string;
}

interface LiveAlioRuleItem {
  seq: string;
  apbaId: string;
  agencyName: string;
  title: string;
  categoryDivis: string;
  disclosureDate: string;
  effectiveDate: string;
}

interface AdminAlioTabProps {
  apiKeyConfigured: boolean;
  presets: AlioPresetSummary[];
  syncedRecords: UploadedSummary[];
  onRefresh: () => Promise<void>;
}

export function AdminAlioTab({ presets, syncedRecords, onRefresh }: AdminAlioTabProps) {
  const [searchType, setSearchType] = useState<"apbaNa" | "title">("apbaNa");
  const [keyword, setKeyword] = useState("");
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveRules, setLiveRules] = useState<LiveAlioRuleItem[] | null>(null);
  const [liveTotalCnt, setLiveTotalCnt] = useState<number>(0);

  const [syncingSeq, setSyncingSeq] = useState<string | null>(null);
  const [syncingPresetId, setSyncingPresetId] = useState<string | null>(null);
  const [alioMsg, setAlioMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSearchLiveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchingLive(true);
    setAlioMsg(null);
    try {
      const res = await fetch(
        `/api/alio/autosync?liveRules=${encodeURIComponent(keyword.trim())}&searchType=${searchType}`
      );
      const json = (await res.json()) as {
        success?: boolean;
        totalCnt?: number;
        items?: LiveAlioRuleItem[];
        error?: string;
      };
      if (!res.ok || !json.success) {
        setAlioMsg({ type: "err", text: json.error || "알리오 실시간 사규 조회에 실패했습니다." });
      } else {
        setLiveRules(json.items ?? []);
        setLiveTotalCnt(json.totalCnt ?? 0);
      }
    } catch {
      setAlioMsg({ type: "err", text: "알리오 실시간 검색 중 네트워크 오류가 발생했습니다." });
    } finally {
      setSearchingLive(false);
    }
  };

  const handleSyncSingleRule = async (item: LiveAlioRuleItem) => {
    setSyncingSeq(item.seq);
    setAlioMsg(null);
    try {
      const res = await fetch("/api/alio/autosync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "syncRule", seq: item.seq, scope: "benchmark" }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        action?: "created" | "updated";
        fileName?: string;
        record?: { name: string; organization: string; articleCount: number };
        error?: string;
      };
      if (!res.ok || !json.success) {
        setAlioMsg({ type: "err", text: json.error || "사규 원문 수집에 실패했습니다." });
      } else {
        setAlioMsg({
          type: "ok",
          text: `[${json.action === "updated" ? "최신 개정본 갱신" : "신규 등록"}] ${json.record?.organization} 「${item.title}」 (${json.fileName}, ${json.record?.articleCount}개 조문) 반영 완료!`,
        });
        await onRefresh();
      }
    } finally {
      setSyncingSeq(null);
    }
  };

  const handleSyncPresetAgency = async (p: AlioPresetSummary) => {
    setSyncingPresetId(p.agencyId);
    setAlioMsg(null);
    try {
      const res = await fetch("/api/alio/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "preset",
          agencyId: p.agencyId,
          agencyName: p.agencyName,
          category: p.category,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        record?: UploadedSummary;
        error?: string;
      };
      if (!res.ok || !json.success) {
        setAlioMsg({ type: "err", text: json.error || "동기화에 실패했습니다." });
      } else {
        setAlioMsg({
          type: "ok",
          text: `「${json.record?.organization}」 최신 알리오 공시 사규(${json.record?.articleCount}개 조문)를 반영했습니다.`,
        });
        await onRefresh();
      }
    } finally {
      setSyncingPresetId(null);
    }
  };

  return (
    <div className="space-y-5">
      <AlioAutoSyncPanel onSynced={onRefresh} />

      {alioMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
            alioMsg.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {alioMsg.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          {alioMsg.text}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#1D4ED8]" />
            알리오(alio.go.kr) 전국 공공기관 내부규정 실시간 검색 · 개별 가져오기
          </div>
          {liveRules !== null && (
            <button
              type="button"
              onClick={() => {
                setLiveRules(null);
                setKeyword("");
              }}
              className="text-[11px] text-[#1D4ED8] hover:underline cursor-pointer"
            >
              검색 닫기
            </button>
          )}
        </div>

        <form onSubmit={handleSearchLiveRules} className="flex flex-wrap gap-2">
          <select
            value={searchType}
            onChange={(e) => setSearchType(e.target.value as "apbaNa" | "title")}
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
          >
            <option value="apbaNa">기관명으로 검색</option>
            <option value="title">규정명으로 검색</option>
          </select>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={
                searchType === "apbaNa"
                  ? "기관명 입력 (비워두면 전국 최신 업데이트 사규 조회)"
                  : "규정명 입력 (예: 취업규칙, 여비규정, 복리후생...)"
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>
          <button
            type="submit"
            disabled={searchingLive}
            className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            {searchingLive ? "실시간 조회 중..." : "알리오 실시간 조회"}
          </button>
        </form>

        {liveRules !== null ? (
          <div className="space-y-2">
            <div className="text-[11.5px] text-slate-500 font-medium">
              알리오 실시간 검색 결과 총 <strong>{liveTotalCnt.toLocaleString()}</strong>건 중 최신{" "}
              {liveRules.length}건 표시
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {liveRules.map((item) => {
                const alreadySynced = syncedRecords.some((r) => r.id === `alio-rule-${item.seq}`);
                const isSyncing = syncingSeq === item.seq;
                return (
                  <div
                    key={item.seq}
                    className="p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/80"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {item.agencyName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1D4ED8] text-[10.5px] font-semibold">
                          {item.categoryDivis}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          시행·개정 {item.effectiveDate} (공시 {item.disclosureDate})
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-1 truncate">
                        {item.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`https://www.alio.go.kr/occasional/ruleDtl.do?seq=${item.seq}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                      >
                        원문보기
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => void handleSyncSingleRule(item)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          alreadySynced
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                            : "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                        }`}
                      >
                        {isSyncing ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        {alreadySynced ? "재수집(최신화)" : "원문 가져오기"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {presets.map((p) => {
              const isSyncing = syncingPresetId === p.agencyId;
              return (
                <div
                  key={p.agencyId}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 bg-slate-50/50"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{p.agencyName}</div>
                    <div className="text-[11px] text-slate-400 truncate">{p.category}</div>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleSyncPresetAgency(p)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#1D4ED8] text-slate-700 hover:text-[#1D4ED8] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {isSyncing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    최신 사규 가져오기
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AlioDirectUrlForm
        onSuccess={async (text) => {
          setAlioMsg({ type: "ok", text });
          await onRefresh();
        }}
        onError={(text) => setAlioMsg({ type: "err", text })}
      />
    </div>
  );
}

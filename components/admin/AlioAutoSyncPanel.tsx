"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw, Clock, Plus, Trash2, CheckCircle2, ExternalLink, Loader2, Building2, Zap,
} from "lucide-react";

interface WatchedAgency {
  id: string; agencyName: string; scope: "official" | "benchmark"; maxRules: number;
}

interface SyncLogEntry {
  timestamp: string; trigger: "scheduled" | "manual" | "single"; agencyName: string;
  regulationTitle: string; seq: string; action: "created" | "updated";
  effectiveDate: string; disclosureDate: string; fileName: string; articleCount: number; alioUrl: string;
}

interface AutoSyncConfig {
  enabled: boolean; intervalMinutes: number; watchNationwideFeed: boolean;
  watchedAgencies: WatchedAgency[]; lastRunAt: string | null; nextRunAt: string | null;
  lastResultSummary: string; recentLogs: SyncLogEntry[];
}

export function AlioAutoSyncPanel({ onSynced }: { onSynced: () => Promise<void> }) {
  const [config, setConfig] = useState<AutoSyncConfig | null>(null);
  const [running, setRunning] = useState(false);
  const [syncingTarget, setSyncingTarget] = useState<string | null>(null);
  const [newAgencyName, setNewAgencyName] = useState("");
  const [newScope, setNewScope] = useState<"benchmark" | "official">("benchmark");
  const [newMaxRules, setNewMaxRules] = useState(3);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/alio/autosync");
      if (res.ok) {
        const json = (await res.json()) as { running?: boolean; config?: AutoSyncConfig };
        setRunning(Boolean(json.running));
        if (json.config) setConfig(json.config);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const poll = setInterval(() => void loadStatus(), 15_000);
    return () => clearInterval(poll);
  }, [loadStatus]);

  const postAction = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/alio/autosync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = (await res.json()) as { config?: AutoSyncConfig };
      if (json.config) setConfig(json.config);
    }
    return res;
  };

  const handleAddAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgencyName.trim()) return;
    await postAction({
      action: "addAgency",
      agencyName: newAgencyName.trim(),
      scope: newScope,
      maxRules: newMaxRules,
    });
    setNewAgencyName("");
  };

  const handleRunNow = async (agencyName?: string) => {
    setRunning(true);
    setSyncingTarget(agencyName || "ALL");
    setStatusMsg(null);
    try {
      const res = await fetch("/api/alio/autosync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "runNow", agencyName }),
      });
      const json = (await res.json()) as {
        config?: AutoSyncConfig;
        result?: {
          checkedRules: number;
          createdCount: number;
          updatedCount: number;
          unchangedCount: number;
        };
      };
      if (json.config) setConfig(json.config);
      if (json.result) {
        const r = json.result;
        setStatusMsg(
          `점검 완료: 총 ${r.checkedRules}건 확인 (신규 ${r.createdCount}건 · 개정 업데이트 ${r.updatedCount}건 · 최신 유지 ${r.unchangedCount}건)`
        );
      }
      await onSynced();
    } finally {
      setRunning(false);
      setSyncingTarget(null);
    }
  };

  const fmtTime = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("ko-KR", { hour12: false }) : "미실행";

  if (!config) {
    return (
      <div className="rounded-2xl border border-slate-200 p-4 text-xs text-slate-500 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
        알리오 자동 업데이트 설정을 불러오는 중입니다...
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1D4ED8] text-white">
              <Zap className="w-3 h-3" />
              ALIO 실시간 자동 동기화
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                config.enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
              }`}
            >
              {config.enabled ? "자동 감시 켜짐" : "일시 정지됨"}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            <strong>alio.go.kr</strong> 내부규정 공시를 주기적으로 확인하여 공공기관 사규가 제·개정되면 최신 원문(PDF·HWPX·DOCX 등)을 자동으로 내려받아 업데이트합니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={config.intervalMinutes}
            onChange={(e) =>
              void postAction({ action: "updateConfig", intervalMinutes: Number(e.target.value) })
            }
            className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
            aria-label="자동 점검 주기"
          >
            <option value={15}>15분마다 확인</option>
            <option value={30}>30분마다 확인</option>
            <option value={60}>1시간마다 확인</option>
            <option value={360}>6시간마다 확인</option>
            <option value={1440}>24시간마다 확인</option>
          </select>

          <button
            type="button"
            onClick={() => void postAction({ action: "updateConfig", enabled: !config.enabled })}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              config.enabled
                ? "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
                : "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {config.enabled ? "자동 동기화 끄기" : "자동 동기화 켜기"}
          </button>

          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunNow()}
            className="px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {running && syncingTarget === "ALL" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {running ? "점검 중..." : "지금 즉시 업데이트 확인"}
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-white/90 border border-slate-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            최근 점검: <strong className="text-slate-800">{fmtTime(config.lastRunAt)}</strong>
          </span>
          <span>
            다음 자동 점검:{" "}
            <strong className="text-[#1D4ED8]">
              {config.enabled ? fmtTime(config.nextRunAt) : "꺼짐"}
            </strong>
          </span>
        </div>
        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={config.watchNationwideFeed}
            onChange={(e) =>
              void postAction({ action: "updateConfig", watchNationwideFeed: e.target.checked })
            }
            className="rounded border-slate-300"
          />
          전국 공공기관 최신 개정 피드 함께 수집
        </label>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          {statusMsg}
        </div>
      )}

      <div className="space-y-2.5">
        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
          자동 업데이트 추적 대상 공공기관 ({config.watchedAgencies.length}개 기관)
        </div>

        <div className="flex flex-wrap gap-2">
          {config.watchedAgencies.map((ag) => (
            <div
              key={ag.id}
              className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl bg-white border border-slate-200 text-xs"
            >
              <span className="font-bold text-slate-900">{ag.agencyName}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  ag.scope === "official" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-600"
                }`}
              >
                {ag.scope === "official" ? "우리기관" : "타기관"} · {ag.maxRules}건
              </span>
              <button
                type="button"
                disabled={running}
                onClick={() => void handleRunNow(ag.agencyName)}
                title="이 기관만 즉시 점검"
                className="p-1 rounded hover:bg-blue-50 text-[#1D4ED8] cursor-pointer"
              >
                {running && syncingTarget === ag.agencyName ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void postAction({ action: "removeAgency", agencyId: ag.id })}
                title="추적 해제"
                className="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddAgency} className="flex flex-wrap gap-2 pt-1">
          <input
            type="text"
            value={newAgencyName}
            onChange={(e) => setNewAgencyName(e.target.value)}
            placeholder="추적할 공공기관명 추가 (예: 한국수자원공사, 국민건강보험공단...)"
            className="flex-1 min-w-[210px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
          />
          <select
            value={newScope}
            onChange={(e) => setNewScope(e.target.value as "benchmark" | "official")}
            className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium"
          >
            <option value="benchmark">타기관 비교 사규</option>
            <option value="official">우리기관 공식 사규</option>
          </select>
          <select
            value={newMaxRules}
            onChange={(e) => setNewMaxRules(Number(e.target.value))}
            className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium"
          >
            <option value={3}>최신 3건</option>
            <option value={5}>최신 5건</option>
            <option value={10}>최신 10건</option>
          </select>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            추적 기관 추가
          </button>
        </form>
      </div>

      {config.recentLogs.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[11.5px] font-bold text-slate-700">
            최근 알리오 사규 자동 감지 · 업데이트 이력 ({config.recentLogs.length}건)
          </div>
          <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {config.recentLogs.slice(0, 12).map((log, i) => (
              <div
                key={`${log.seq}-${log.timestamp}-${i}`}
                className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      log.action === "updated"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {log.action === "updated" ? "개정 자동업데이트" : "신규 수집"}
                  </span>
                  <span className="font-bold text-slate-800">{log.agencyName}</span>
                  <span className="text-slate-700 truncate max-w-[280px]">
                    「{log.regulationTitle}」
                  </span>
                  <span className="text-slate-400">
                    시행·개정 {log.effectiveDate} · {log.articleCount}개 조문
                  </span>
                </div>
                <a
                  href={log.alioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 shrink-0 font-semibold"
                >
                  알리오 원문
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

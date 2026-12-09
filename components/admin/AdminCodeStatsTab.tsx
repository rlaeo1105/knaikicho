"use client";

import { useCallback, useEffect, useState } from "react";
import { Code2, RefreshCw, CheckCircle2, AlertTriangle, Scissors } from "lucide-react";
import { getKoreanFeatureLabel } from "@/lib/moduleCatalog";

interface FileCodeStat {
  file: string;
  category: string;
  lines: number;
  codeLines: number;
  bytes: number;
  status: "good" | "warn" | "split";
}

interface CodeStatsResponse {
  summary: {
    totalFiles: number;
    totalLines: number;
    totalCodeLines: number;
    avgLines: number;
    splitRecommendedCount: number;
  };
  files: FileCodeStat[];
}

export function AdminCodeStatsTab() {
  const [data, setData] = useState<CodeStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/code-stats");
      if (res.ok) {
        setData((await res.json()) as CodeStatsResponse);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Code2 className="w-4 h-4 text-[#1D4ED8]" />
            JS/TS 모듈별 코드 수 · 최적화 현황
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            기능별 250줄 이하 유지 권장 (251~350줄: 주의 / 351줄↑: 분리 권장)
          </p>
        </div>
        <button
          type="button"
          onClick={loadStats}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          새로고침
        </button>
      </div>

      {data && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">전체 모듈</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">
                {data.summary.totalFiles}개
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">총 줄 수</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">
                {data.summary.totalLines.toLocaleString()}줄
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">파일당 평균</div>
              <div className="text-lg font-bold text-[#1D4ED8] mt-0.5">
                {data.summary.avgLines}줄
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">분리 권장(350↑)</div>
              <div
                className={`text-lg font-bold mt-0.5 ${
                  data.summary.splitRecommendedCount > 0 ? "text-amber-600" : "text-emerald-600"
                }`}
              >
                {data.summary.splitRecommendedCount}개
              </div>
            </div>
          </div>

          {/* Status Threshold Criteria Legend */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3.5 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="flex items-start gap-2 bg-white rounded-xl p-2.5 border border-emerald-200/70">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-bold shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                최적
              </span>
              <div>
                <div className="font-bold text-slate-800">250줄 이하</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  한눈에 파악되고 협업 충돌이 적은 이상적인 크기
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 bg-white rounded-xl p-2.5 border border-amber-200/70">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10.5px] font-bold shrink-0">
                <AlertTriangle className="w-3 h-3" />
                주의
              </span>
              <div>
                <div className="font-bold text-slate-800">251 ~ 350줄</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  실행 문제는 없으나 기능 추가 시 분리 검토 권장
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 bg-white rounded-xl p-2.5 border border-red-200/70">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10.5px] font-bold shrink-0">
                <Scissors className="w-3 h-3" />
                분리 권장
              </span>
              <div>
                <div className="font-bold text-slate-800">351줄 이상</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  유지보수·협업 편의를 위해 역할별 분리를 권장
                </div>
              </div>
            </div>
          </div>

          {/* File Table */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden">
            <div className="max-h-[46vh] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">기능명 · 파일 경로</th>
                    <th className="py-2.5 px-3">구분</th>
                    <th className="py-2.5 px-3 text-right">전체 줄</th>
                    <th className="py-2.5 px-3 text-right">코드 줄</th>
                    <th className="py-2.5 px-3 text-center">상태</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.files.map((item) => (
                    <tr key={item.file} className="hover:bg-slate-50/80">
                      <td className="py-2 px-3.5">
                        <div className="font-semibold text-slate-900 text-[12px]">
                          {getKoreanFeatureLabel(item.file)}
                        </div>
                        <div className="font-mono text-[10.5px] text-slate-400 mt-0.5">
                          {item.file}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-500">{item.category}</td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                        {item.lines}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500">{item.codeLines}</td>
                      <td className="py-2 px-3 text-center">
                        {item.status === "good" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            최적
                          </span>
                        )}
                        {item.status === "warn" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10.5px] font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            주의
                          </span>
                        )}
                        {item.status === "split" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10.5px] font-semibold">
                            <Scissors className="w-3 h-3" />
                            분리 권장
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

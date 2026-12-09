"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from "lucide-react";

interface SecurityCheckItem {
  id: string;
  category: string;
  title: string;
  guidelineRef: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

interface SecurityAuditResponse {
  checkedAt: string;
  scannedFilesCount: number;
  summary: {
    total: number;
    passed: number;
    warn: number;
    fail: number;
    complianceRate: number;
  };
  checks: SecurityCheckItem[];
}

export function AdminSecurityTab() {
  const [data, setData] = useState<SecurityAuditResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const runAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/security-audit");
      if (res.ok) {
        setData((await res.json()) as SecurityAuditResponse);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runAudit();
  }, [runAudit]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            공공기관 보안약점 · AI 운영 지침 실시간 준수 점검
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            악성 스크립트·시크릿 노출·파일 업로드·SSRF·AI 환각 방지 지침을 실제 소스코드 기준으로 점검합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={runAudit}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          실시간 재점검
        </button>
      </div>

      {data && (
        <>
          {/* Compliance Score Banner */}
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              data.summary.fail === 0 && data.summary.warn === 0
                ? "bg-emerald-50/80 border-emerald-200"
                : data.summary.fail > 0
                  ? "bg-red-50/80 border-red-200"
                  : "bg-amber-50/80 border-amber-200"
            }`}
          >
            <div>
              <div className="text-xs font-bold text-slate-700">
                전체 지침 준수율 ({data.scannedFilesCount}개 소스 파일 스캔 완료)
              </div>
              <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                {data.summary.complianceRate}% ({data.summary.passed} / {data.summary.total} 항목 통과)
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800">
                통과 {data.summary.passed}
              </span>
              {data.summary.warn > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">
                  권고 {data.summary.warn}
                </span>
              )}
              {data.summary.fail > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800">
                  위험 {data.summary.fail}
                </span>
              )}
            </div>
          </div>

          {/* Detailed Checklist */}
          <div className="space-y-2.5">
            {data.checks.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 flex items-start gap-3"
              >
                <div className="mt-0.5 shrink-0">
                  {item.status === "pass" && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  )}
                  {item.status === "warn" && (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  )}
                  {item.status === "fail" && (
                    <XCircle className="w-4 h-4 text-red-600" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{item.title}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10.5px] font-semibold">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 mt-1 leading-relaxed">
                    {item.detail}
                  </p>
                  <div className="text-[10.5px] text-slate-400 mt-1">
                    근거 지침: {item.guidelineRef}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

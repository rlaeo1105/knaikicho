"use client";

import { useCallback, useEffect, useState } from "react";
import {
  GitCommitHorizontal,
  UploadCloud,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Eye,
  Loader2,
  FileCode2,
  Trash2,
} from "lucide-react";
import { FEATURE_AREAS, getKoreanFeatureLabel } from "@/lib/moduleCatalog";

interface PatchFileRecord {
  targetPath: string;
  isNew: boolean;
  lines: number;
  bytes: number;
}

interface PatchHistoryEntry {
  version: string;
  timestamp: string;
  author: string;
  summary: string;
  action: "deploy" | "rollback";
  rolledBackFrom?: string;
  files: PatchFileRecord[];
  checks: {
    securityPassed: boolean;
    tscPassed: boolean;
  };
}

interface StagedPatchFile {
  file: File;
  targetPath: string;
}

interface PreviewFileItem {
  targetPath: string;
  featureLabel: string;
  status: "new" | "overwrite";
  lines: number;
  bytes: number;
  isSharedCore: boolean;
  recentTouch?: {
    version: string;
    author: string;
    timestamp: string;
  };
  valid: boolean;
  issues: string[];
}

interface PatchPreviewResult {
  files: PreviewFileItem[];
  warnings: string[];
  summary?: {
    total: number;
    newCount: number;
    overwriteCount: number;
    sharedCount: number;
    invalidCount: number;
  };
}

export function AdminPatchTab() {
  const [currentVersion, setCurrentVersion] = useState("v1.0.0");
  const [nextVersion, setNextVersion] = useState("v1.0.1");
  const [history, setHistory] = useState<PatchHistoryEntry[]>([]);

  const [author, setAuthor] = useState("");
  const [summary, setSummary] = useState("");
  const [staged, setStaged] = useState<StagedPatchFile[]>([]);
  const [preview, setPreview] = useState<PatchPreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [rollingBackVersion, setRollingBackVersion] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
    details?: string[];
  } | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/patches");
      if (res.ok) {
        const json = (await res.json()) as {
          currentVersion: string;
          nextVersion: string;
          history: PatchHistoryEntry[];
        };
        setCurrentVersion(json.currentVersion);
        setNextVersion(json.nextVersion);
        setHistory(json.history ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (staged.length === 0) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const runPreview = async () => {
      setPreviewLoading(true);
      try {
        const fd = new FormData();
        fd.append(
          "targetPaths",
          JSON.stringify(staged.map((s) => s.targetPath))
        );
        for (const s of staged) {
          fd.append("files", s.file);
        }
        const res = await fetch("/api/admin/patches/preview", {
          method: "POST",
          body: fd,
        });
        if (!cancelled && res.ok) {
          const json = (await res.json()) as PatchPreviewResult;
          setPreview(json);
        }
      } catch {
        // ignore preview failure
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    };
    const timer = setTimeout(runPreview, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [staged]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const mapped = files.map((file) => ({
      file,
      targetPath: file.name.endsWith(".zip")
        ? "(ZIP 내부 폴더 경로 자동 매핑)"
        : `components/${file.name}`,
    }));
    setStaged((prev) => [...prev, ...mapped]);
    setStatusMsg(null);
    e.target.value = "";
  };

  const handleDeploy = async () => {
    if (staged.length === 0) return;
    setDeploying(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("author", author.trim() || "담당자");
      fd.append("summary", summary.trim() || "모듈 패치 반영");
      fd.append(
        "targetPaths",
        JSON.stringify(staged.map((s) => s.targetPath))
      );
      for (const s of staged) {
        fd.append("files", s.file);
      }

      const res = await fetch("/api/admin/patches", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
        details?: string[];
      };

      if (!res.ok || !json.success) {
        setStatusMsg({
          type: "err",
          text: json.error || "패치 검증에 실패했습니다.",
          details: json.details,
        });
      } else {
        setStatusMsg({
          type: "ok",
          text: json.message || "검증 통과 및 시스템 반영이 완료되었습니다.",
        });
        setStaged([]);
        setSummary("");
        await loadHistory();
      }
    } catch {
      setStatusMsg({
        type: "err",
        text: "패치 반영 중 네트워크 오류가 발생했습니다.",
      });
    } finally {
      setDeploying(false);
    }
  };

  const handleRollback = async (version: string) => {
    setRollingBackVersion(version);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/patches/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, author: author.trim() || "메인 관리자" }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.success) {
        setStatusMsg({ type: "err", text: json.error || "복구에 실패했습니다." });
      } else {
        setStatusMsg({ type: "ok", text: json.message || "이전 상태로 복구했습니다." });
        await loadHistory();
      }
    } finally {
      setRollingBackVersion(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
            <GitCommitHorizontal className="w-4 h-4" />
            모듈 패치 검증 · 자동 반영 · 버전관리 (No-Git 협업)
          </div>
          <p className="text-[11.5px] text-slate-300 mt-1">
            팀원 파일을 올리면 보안·타입(`tsc`) 검증 후 이상 없을 때만 백업 스냅샷 생성 및 실 폴더에 자동 반영합니다.
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[10.5px] text-slate-400">현재 버전</div>
          <div className="text-sm font-extrabold text-emerald-400">{currentVersion}</div>
        </div>
      </div>

      {/* Upload & Metadata */}
      <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="작업자명 (예: 김주임)"
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium"
          />
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="반영 사유 (예: HWPX 출력 모듈 추가)"
            className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <UploadCloud className="w-4 h-4" />
            패치 파일 선택 (.ts · .tsx · .json · .zip)
            <input
              type="file"
              multiple
              accept=".ts,.tsx,.js,.jsx,.json,.css,.zip"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>

          {staged.length > 0 && (
            <button
              type="button"
              onClick={handleDeploy}
              disabled={deploying}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {deploying ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  보안 · 타입 검증 중...
                </>
              ) : (
                `${nextVersion} 검증 후 자동 반영`
              )}
            </button>
          )}
        </div>

        {staged.length > 0 && (
          <div className="space-y-2 pt-1">
            {staged.map((item, idx) => {
              const isZip = item.file.name.endsWith(".zip");
              const matchedArea = FEATURE_AREAS.find((a) =>
                item.targetPath.startsWith(a.targetDir)
              );
              return (
                <div
                  key={`${item.file.name}-${idx}`}
                  className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {isZip
                            ? "📦 ZIP 일괄 패키지"
                            : getKoreanFeatureLabel(item.targetPath)}
                        </div>
                        <div className="font-mono text-[10.5px] text-slate-400 truncate">
                          {item.file.name}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isZip && (
                        <select
                          value={matchedArea?.id ?? "common-ui"}
                          onChange={(e) => {
                            const area = FEATURE_AREAS.find((a) => a.id === e.target.value);
                            if (!area) return;
                            const nextPath = `${area.targetDir}${item.file.name}`;
                            setStaged((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, targetPath: nextPath } : s
                              )
                            );
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer"
                        >
                          {FEATURE_AREAS.map((area) => (
                            <option key={area.id} value={area.id}>
                              {area.koreanLabel}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => setStaged((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="제외"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] text-slate-400 shrink-0">저장 경로:</span>
                    <input
                      type="text"
                      value={item.targetPath}
                      disabled={isZip}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStaged((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, targetPath: val } : s))
                        );
                      }}
                      className="flex-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-600 disabled:opacity-60"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pre-deploy Preview & Conflict Warning */}
        {staged.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#1D4ED8]" />
                반영 전 포함 파일 미리보기
                {previewLoading && (
                  <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                )}
              </div>
              {preview?.summary && (
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    총 {preview.summary.total}개
                  </span>
                  {preview.summary.newCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      신규 {preview.summary.newCount}
                    </span>
                  )}
                  {preview.summary.overwriteCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                      덮어쓰기 {preview.summary.overwriteCount}
                    </span>
                  )}
                  {preview.summary.sharedCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                      공통파일 주의 {preview.summary.sharedCount}
                    </span>
                  )}
                  {preview.summary.invalidCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-800">
                      차단 {preview.summary.invalidCount}
                    </span>
                  )}
                </div>
              )}
            </div>

            {preview && preview.warnings.length > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 space-y-1">
                {preview.warnings.map((w, i) => (
                  <div
                    key={i}
                    className="text-[11px] text-amber-900 font-medium flex items-start gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {preview && preview.files.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {preview.files.map((pf, i) => (
                  <div
                    key={`${pf.targetPath}-${i}`}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] space-y-1 ${
                      !pf.valid
                        ? "bg-red-50/60 border-red-200"
                        : pf.isSharedCore
                        ? "bg-amber-50/50 border-amber-200"
                        : "bg-slate-50/70 border-slate-200/80"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            pf.status === "new"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {pf.status === "new" ? "신규" : "덮어쓰기"}
                        </span>
                        <span className="font-mono font-semibold text-slate-800 break-all">
                          {pf.targetPath}
                        </span>
                        <span className="text-[10.5px] text-slate-500">
                          ({pf.featureLabel})
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {pf.lines}줄
                      </span>
                    </div>

                    {(pf.isSharedCore || pf.recentTouch || !pf.valid) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {pf.isSharedCore && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                            ⚠️ 공통 핵심 파일 (메인 확인 필요)
                          </span>
                        )}
                        {pf.recentTouch && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-semibold">
                            최근 수정: {pf.recentTouch.version} ({pf.recentTouch.author})
                          </span>
                        )}
                        {!pf.valid &&
                          pf.issues.map((iss, j) => (
                            <span
                              key={j}
                              className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-semibold"
                            >
                              ❌ {iss}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border space-y-1.5 ${
            statusMsg.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <div className="font-bold flex items-center gap-2">
            {statusMsg.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            {statusMsg.text}
          </div>
          {statusMsg.details && statusMsg.details.length > 0 && (
            <pre className="text-[11px] whitespace-pre-wrap bg-white/80 rounded-lg p-2.5 border border-red-200/70 max-h-32 overflow-y-auto font-mono">
              {statusMsg.details.join("\n")}
            </pre>
          )}
        </div>
      )}

      {/* Version & Work History */}
      <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <div className="text-xs font-bold text-slate-800">
          버전 관리 & 작업 히스토리 ({history.length}건)
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            아직 반영된 패치 이력이 없습니다. (초기 기준 버전: v1.0.0)
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {history.map((entry) => (
              <div
                key={entry.version}
                className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold text-[11px]">
                      {entry.version}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                        entry.action === "rollback"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {entry.action === "rollback" ? "롤백 복구" : "검증 반영"}
                    </span>
                    <span className="font-bold text-slate-900">{entry.summary}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    작업자: {entry.author} · {entry.timestamp.slice(0, 16).replace("T", " ")} · 파일{" "}
                    {entry.files.length}개 ({entry.files.map((f) => f.targetPath).join(", ")})
                  </div>
                </div>

                {entry.action === "deploy" && (
                  <button
                    type="button"
                    onClick={() => handleRollback(entry.version)}
                    disabled={rollingBackVersion === entry.version}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-amber-400 hover:text-amber-800 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {rollingBackVersion === entry.version ? "복구 중..." : "이전으로 복구"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  FileText,
  CheckCircle2,
  Trash2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { getAllRegulations } from "@/lib/ai";
import { OFFICIAL_DEPARTMENTS } from "@/components/main/DepartmentGrid";

export interface UploadedSummary {
  id: string;
  name: string;
  organization: string;
  scope: "official" | "benchmark";
  sourceType: "upload" | "alio";
  department: string;
  fileName?: string;
  alioUrl?: string;
  uploadedAt: string;
  articleCount: number;
  preview?: string;
}

interface AdminUploadTabProps {
  orgName: string;
  uploadedRecords: UploadedSummary[];
  onRefresh: () => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
}

export function AdminUploadTab({
  orgName,
  uploadedRecords,
  onRefresh,
  onDeleteRecord,
}: AdminUploadTabProps) {
  const [uploadScope, setUploadScope] = useState<"official" | "benchmark">("official");
  const [uploadOrg, setUploadOrg] = useState("우리 회사");
  const [uploadDept, setUploadDept] = useState("기획조정처");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const existingRegs = getAllRegulations();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setPendingFiles((prev) => [...prev, ...files]);
    setUploadMsg(null);
  };

  const handleUploadSubmit = async () => {
    if (pendingFiles.length === 0) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const fd = new FormData();
      fd.append("scope", uploadScope);
      fd.append(
        "organization",
        uploadScope === "official" ? orgName : uploadOrg.trim() || "타기관"
      );
      fd.append("department", uploadDept);
      for (const f of pendingFiles) {
        fd.append("files", f);
      }

      const res = await fetch("/api/regulations/upload", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        success?: boolean;
        savedCount?: number;
        errors?: { fileName: string; reason: string }[];
        error?: string;
      };

      if (!res.ok || !json.success) {
        setUploadMsg({
          type: "err",
          text: json.errors?.[0]?.reason || json.error || "업로드에 실패했습니다.",
        });
      } else {
        setUploadMsg({
          type: "ok",
          text: `${json.savedCount}건의 사규가 파싱되어 AI 검색 컨텍스트에 즉시 반영되었습니다.`,
        });
        setPendingFiles([]);
        await onRefresh();
      }
    } catch {
      setUploadMsg({ type: "err", text: "파일 업로드 중 네트워크 오류가 발생했습니다." });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">등록 구분</label>
          <select
            value={uploadScope}
            onChange={(e) =>
              setUploadScope(e.target.value === "benchmark" ? "benchmark" : "official")
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
          >
            <option value="official">우리 기관 공식 사규</option>
            <option value="benchmark">타기관 비교용 사규</option>
          </select>
        </div>

        {uploadScope === "official" ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">운용부서</label>
            <select
              value={uploadDept}
              onChange={(e) => setUploadDept(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
            >
              {OFFICIAL_DEPARTMENTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              비교 대상 기관명
            </label>
            <input
              type="text"
              value={uploadOrg}
              onChange={(e) => setUploadOrg(e.target.value)}
              placeholder="예: 한국철도공사"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
            />
          </div>
        )}

        <div className="flex items-end">
          <label className="w-full text-center px-3 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer transition-colors">
            + 파일 선택 (PDF·HWPX·DOCX·TXT)
            <input
              type="file"
              multiple
              accept=".pdf,.hwpx,.docx,.txt,.md,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {pendingFiles.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              파싱 및 등록 대기 ({pendingFiles.length}건)
            </span>
            <button
              type="button"
              onClick={handleUploadSubmit}
              disabled={uploading}
              className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  파싱 중...
                </>
              ) : (
                "서버에 등록 실행"
              )}
            </button>
          </div>
          {pendingFiles.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 text-xs border border-slate-200"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <span className="font-semibold text-slate-800 truncate">{file.name}</span>
                <span className="text-slate-400 shrink-0">
                  ({Math.max(1, Math.round(file.size / 1024))} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                className="text-slate-400 hover:text-red-600 cursor-pointer"
                aria-label="대기열에서 제거"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {uploadMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
            uploadMsg.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {uploadMsg.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          {uploadMsg.text}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            추가 등록된 사규 ({uploadedRecords.length}건) · AI 검색 즉시 반영
          </span>
          <span className="text-[11px] text-slate-400">
            기본 내장 사규 {existingRegs.length}종 별도
          </span>
        </div>

        {uploadedRecords.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            아직 업로드되거나 알리오에서 가져온 추가 사규가 없습니다.
          </p>
        ) : (
          <div className="space-y-2">
            {uploadedRecords.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      rec.sourceType === "alio"
                        ? "bg-indigo-100 text-indigo-800"
                        : "bg-blue-100 text-[#1D4ED8]"
                    }`}
                  >
                    {rec.sourceType === "alio" ? "ALIO 공시" : "파일 업로드"}
                  </span>
                  <span className="font-bold text-slate-900 truncate">{rec.name}</span>
                  <span className="text-slate-400">
                    ({rec.organization} · {rec.articleCount}개 조문)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteRecord(rec.id)}
                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  title="삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

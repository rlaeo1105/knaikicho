"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import type { UploadedSummary } from "@/components/admin/AdminUploadTab";

interface AlioDirectUrlFormProps {
  onSuccess: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}

export function AlioDirectUrlForm({ onSuccess, onError }: AlioDirectUrlFormProps) {
  const [alioUrl, setAlioUrl] = useState("");
  const [alioUrlOrg, setAlioUrlOrg] = useState("");
  const [alioUrlRegName, setAlioUrlRegName] = useState("");
  const [syncingUrl, setSyncingUrl] = useState(false);

  const handleSyncAlioUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alioUrl.trim()) return;
    setSyncingUrl(true);
    try {
      const res = await fetch("/api/alio/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "url",
          alioUrl: alioUrl.trim(),
          organization: alioUrlOrg.trim() || "알리오 공시 기관",
          regulationName: alioUrlRegName.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        record?: UploadedSummary;
        error?: string;
      };
      if (!res.ok || !json.success) {
        onError(json.error || "URL 가져오기에 실패했습니다.");
      } else {
        setAlioUrl("");
        setAlioUrlOrg("");
        setAlioUrlRegName("");
        await onSuccess(
          `「${json.record?.name}」(${json.record?.articleCount}개 조문)을 등록했습니다.`
        );
      }
    } catch {
      onError("URL 가져오기 중 네트워크 오류가 발생했습니다.");
    } finally {
      setSyncingUrl(false);
    }
  };

  return (
    <form
      onSubmit={handleSyncAlioUrl}
      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
    >
      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
        <Link2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
        알리오 사규 상세 URL (ruleDtl.do?seq=...) 또는 첨부파일 URL 직접 가져오기
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          value={alioUrlOrg}
          onChange={(e) => setAlioUrlOrg(e.target.value)}
          placeholder="기관명 (알리오 상세 URL 입력 시 자동 인식)"
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
        />
        <input
          type="text"
          value={alioUrlRegName}
          onChange={(e) => setAlioUrlRegName(e.target.value)}
          placeholder="규정명 (알리오 상세 URL 입력 시 자동 인식)"
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
        />
      </div>
      <div className="flex gap-2">
        <input
          type="url"
          value={alioUrl}
          onChange={(e) => setAlioUrl(e.target.value)}
          placeholder="https://www.alio.go.kr/occasional/ruleDtl.do?seq=... 또는 문서 URL"
          className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
        />
        <button
          type="submit"
          disabled={syncingUrl || !alioUrl.trim()}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          {syncingUrl ? "수집 중..." : "URL 가져오기"}
        </button>
      </div>
    </form>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Settings,
  X,
  Database,
  Shield,
  UploadCloud,
  Building2,
  Globe,
  Code2,
  ShieldCheck,
  GitCommitHorizontal,
} from "lucide-react";
import { AdminUploadTab, type UploadedSummary } from "@/components/admin/AdminUploadTab";
import { AdminAlioTab, type AlioPresetSummary } from "@/components/admin/AdminAlioTab";
import { AdminCodeStatsTab } from "@/components/admin/AdminCodeStatsTab";
import { AdminSecurityTab } from "@/components/admin/AdminSecurityTab";
import { AdminPatchTab } from "@/components/admin/AdminPatchTab";
import { AdminOrgTab, AdminSystemTab } from "@/components/admin/AdminOrgAndSystemTabs";

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
}

type AdminTab = "upload" | "alio" | "patch" | "security" | "codestats" | "org" | "system";

export function AdminModal({ open, onClose }: AdminModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("upload");
  const [orgName, setOrgName] = useState("코레일네트웍스(주)");
  const [uploadedRecords, setUploadedRecords] = useState<UploadedSummary[]>([]);
  const [alioApiConfigured, setAlioApiConfigured] = useState(false);
  const [alioPresets, setAlioPresets] = useState<AlioPresetSummary[]>([]);

  const fetchServerData = useCallback(async () => {
    try {
      const [upRes, alioRes] = await Promise.all([
        fetch("/api/regulations/upload"),
        fetch("/api/alio/sync"),
      ]);
      if (upRes.ok) {
        const upJson = (await upRes.json()) as { records?: UploadedSummary[] };
        setUploadedRecords(upJson.records ?? []);
      }
      if (alioRes.ok) {
        const alioJson = (await alioRes.json()) as {
          apiKeyConfigured?: boolean;
          presets?: AlioPresetSummary[];
        };
        setAlioApiConfigured(Boolean(alioJson.apiKeyConfigured));
        setAlioPresets(alioJson.presets ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    // 앱 최초 실행 시 백그라운드 알리오 자동 동기화 스케줄러 가동
    fetch("/api/alio/autosync?boot=1").catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    fetchServerData();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, fetchServerData]);

  if (!open) return null;

  const handleDeleteRecord = async (id: string) => {
    const res = await fetch(`/api/regulations/upload?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setUploadedRecords((prev) => prev.filter((r) => r.id !== id));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="관리자 모드"
    >
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-6xl h-[88vh] rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-base font-bold">관리자 모드</h3>
              <p className="text-[11px] text-slate-400">
                사규 업로드 · 알리오 연동 · 코드 수 모니터링 · 기관 설정
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-1 shrink-0">
          {[
            { id: "upload" as const, label: "사규 업로드", icon: UploadCloud },
            { id: "alio" as const, label: "알리오(ALIO)", icon: Globe },
            { id: "patch" as const, label: "패치·버전관리", icon: GitCommitHorizontal },
            { id: "security" as const, label: "보안·지침 점검", icon: ShieldCheck },
            { id: "codestats" as const, label: "코드 수 현황", icon: Code2 },
            { id: "org" as const, label: "기관 설정", icon: Building2 },
            { id: "system" as const, label: "시스템 상태", icon: Database },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-[#1D4ED8] text-[#1D4ED8]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === "upload" && (
            <AdminUploadTab
              orgName={orgName}
              uploadedRecords={uploadedRecords}
              onRefresh={fetchServerData}
              onDeleteRecord={handleDeleteRecord}
            />
          )}
          {activeTab === "alio" && (
            <AdminAlioTab
              apiKeyConfigured={alioApiConfigured}
              presets={alioPresets}
              syncedRecords={uploadedRecords.filter((r) => r.sourceType === "alio")}
              onRefresh={fetchServerData}
            />
          )}
          {activeTab === "patch" && <AdminPatchTab />}
          {activeTab === "security" && <AdminSecurityTab />}
          {activeTab === "codestats" && <AdminCodeStatsTab />}
          {activeTab === "org" && (
            <AdminOrgTab orgName={orgName} onChangeOrgName={setOrgName} />
          )}
          {activeTab === "system" && <AdminSystemTab uploadedCount={uploadedRecords.length} />}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11.5px] text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            공식 사규 등록·알리오 연동·코드 진단은 관리자 모드에서만 수행됩니다.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

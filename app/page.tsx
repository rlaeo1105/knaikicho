"use client";

import { useState } from "react";
import {
  Sparkles,
  X,
  CheckCircle2,
  Search,
  Building2,
  FileDiff,
  ClipboardCheck,
  History,
  HelpCircle,
  PlayCircle,
  FlaskConical,
} from "lucide-react";
import { TopNavbar, type NavMenuKey } from "@/components/main/TopNavbar";
import { GlossaryDrawer } from "@/components/main/GlossaryDrawer";
import { DepartmentGrid } from "@/components/main/DepartmentGrid";
import { RecentRevisionsSection } from "@/components/main/RecentRevisionsSection";
import { AdminModal } from "@/components/admin/AdminModal";
import { SearchView } from "@/components/search/SearchView";
import { DraftEditorView } from "@/components/revise/DraftEditorView";
import { ProcedureView } from "@/components/revise/ProcedureView";
import { HistoryView } from "@/components/revise/HistoryView";
import { GuideView } from "@/components/guide/GuideView";
import type {
  GuideSubTab,
  PracticeModeState,
  ReviseSubTab,
  SearchSubTab,
} from "@/lib/types";

export default function HomePage() {
  const [activeMenu, setActiveMenu] = useState<NavMenuKey>("home");
  const [searchSubTab, setSearchSubTab] = useState<SearchSubTab>("ai");
  const [reviseSubTab, setReviseSubTab] = useState<ReviseSubTab>("draft");
  const [guideSubTab, setGuideSubTab] = useState<GuideSubTab>("overview");

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const [selectedRegId, setSelectedRegId] = useState("reg-welfare");
  const [selectedArticleId, setSelectedArticleId] = useState("welfare-10");

  const [practiceMode, setPracticeMode] = useState<PracticeModeState>({
    active: false,
    step: 1,
  });
  const [practiceCompletedToast, setPracticeCompletedToast] = useState(false);

  const handleStartDraftFromArticle = (regId: string, articleId: string) => {
    setSelectedRegId(regId);
    setSelectedArticleId(articleId);
    setActiveMenu("revise");
    setReviseSubTab("draft");
  };

  const handleStartPractice = () => {
    setPracticeMode({ active: true, step: 1 });
    setSelectedRegId("reg-travel");
    setSelectedArticleId("travel-12");
    setActiveMenu("search");
    setSearchSubTab("ai");
  };

  const handleAdvancePracticeStep = (step: 1 | 2 | 3) => {
    setPracticeMode((prev) => (prev.active ? { ...prev, step } : prev));
  };

  const handleFinishPractice = () => {
    setPracticeMode({ active: false, step: 1 });
    setPracticeCompletedToast(true);
    setTimeout(() => setPracticeCompletedToast(false), 3500);
  };

  const showLeftSubmenu = activeMenu !== "home";

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* Top Navigation Bar */}
      <TopNavbar
        activeMenu={activeMenu}
        onSelectMenu={(menu) => setActiveMenu(menu)}
        onOpenGlossary={() => setGlossaryOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {/* Safe Practice Mode Guided Banner */}
      {practiceMode.active && (
        <div className="bg-[#1E3A8A] text-white px-5 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-[13px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              모의 개정 연습 모드 ({practiceMode.step}/3단계)
            </span>
            <span className="text-blue-100">
              {practiceMode.step === 1 &&
                "1단계(검색): 검색된 국내 출장비 조문 하단의 [이 규정으로 바로 개정안 만들기]를 눌러보세요."}
              {practiceMode.step === 2 &&
                "2단계(작성): 우측 편집기에서 [예시 개정안 넣기]를 눌러 신구대조표를 확인한 뒤 절차 진단으로 이동하세요."}
              {practiceMode.step === 3 &&
                "3단계(절차확인): 체크리스트 결과를 확인하고 하단의 [모의 개정 연습 완료하기]를 눌러 마무리하세요!"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPracticeMode({ active: false, step: 1 })}
            aria-label="모의 연습 종료"
            className="text-xs text-blue-200 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            연습 종료
          </button>
        </div>
      )}

      {/* Practice Completed Toast */}
      {practiceCompletedToast && (
        <div className="bg-emerald-600 text-white px-5 sm:px-8 py-3 flex items-center justify-center gap-2 text-sm font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          모의 개정 3단계 연습을 완료했습니다! 이제 실제 사규 개정 업무를 자신 있게 시작해 보세요.
        </div>
      )}

      {/* Main Container: Balanced wide layout on Home, Left Submenu + Workspace on Top-Menu Selection */}
      <div className="flex-1 w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row">
        {showLeftSubmenu && (
          <aside className="w-full lg:w-60 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200/80 p-3 lg:p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-2 hidden lg:block">
              {activeMenu === "search" && "사규검색 메뉴"}
              {activeMenu === "revise" && "사규개정하기 메뉴"}
              {activeMenu === "guide" && "사용안내 메뉴"}
              {activeMenu === "test" && "테스트 메뉴"}
            </div>

            <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible">
              {activeMenu === "search" && (
                <>
                  <SubmenuButton
                    active={searchSubTab === "ai"}
                    onClick={() => setSearchSubTab("ai")}
                    icon={Search}
                    label="AI 사규 검색"
                    desc="자연어 검색 · 타기관 비교"
                  />
                  <SubmenuButton
                    active={searchSubTab === "departments"}
                    onClick={() => setSearchSubTab("departments")}
                    icon={Building2}
                    label="운용부서별 사규"
                    desc="9개 부서별 사규 현황"
                  />
                </>
              )}

              {activeMenu === "revise" && (
                <>
                  <SubmenuButton
                    active={reviseSubTab === "draft"}
                    onClick={() => setReviseSubTab("draft")}
                    icon={FileDiff}
                    label="신구대조표 작성"
                    desc="실시간 Diff · HWP/Word"
                  />
                  <SubmenuButton
                    active={reviseSubTab === "procedure"}
                    onClick={() => setReviseSubTab("procedure")}
                    icon={ClipboardCheck}
                    label="개정 절차 자가진단"
                    desc="부패영향평가 · 이사회"
                  />
                  <SubmenuButton
                    active={reviseSubTab === "history"}
                    onClick={() => setReviseSubTab("history")}
                    icon={History}
                    label="개정 히스토리"
                    desc="과거 버전 · 현행 비교"
                  />
                </>
              )}

              {activeMenu === "guide" && (
                <>
                  <SubmenuButton
                    active={guideSubTab === "overview"}
                    onClick={() => setGuideSubTab("overview")}
                    icon={HelpCircle}
                    label="초보자 3분 가이드"
                    desc="검색→작성→절차 안내"
                  />
                  <SubmenuButton
                    active={guideSubTab === "practice"}
                    onClick={() => {
                      setGuideSubTab("practice");
                      handleStartPractice();
                    }}
                    icon={PlayCircle}
                    label="모의 개정 연습 모드"
                    desc="샘플 규정 3단계 체험"
                  />
                </>
              )}

              {activeMenu === "test" && (
                <SubmenuButton
                  active={true}
                  onClick={() => {}}
                  icon={FlaskConical}
                  label="테스트 화면"
                  desc="상단 메뉴 동작 확인"
                />
              )}
            </nav>
          </aside>
        )}

        {/* Active Content Area */}
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 sm:py-8">
          {/* HOME: First Main Dashboard (AI Search + 9 Departments + Recent Revisions) */}
          {activeMenu === "home" && (
            <div className="max-w-[1380px] mx-auto space-y-7">
              <SearchView
                onStartDraftFromArticle={handleStartDraftFromArticle}
                practiceMode={practiceMode}
                onAdvancePracticeStep={handleAdvancePracticeStep}
                showQuickOverview={false}
              />
              <DepartmentGrid onSelectArticleForDraft={handleStartDraftFromArticle} />
              <RecentRevisionsSection
                onViewHistory={() => {
                  setActiveMenu("revise");
                  setReviseSubTab("history");
                }}
                onStartDraftFromArticle={handleStartDraftFromArticle}
              />
            </div>
          )}

          {/* SEARCH MENU */}
          {activeMenu === "search" && (
            <div className="max-w-[1380px] mx-auto">
              {searchSubTab === "ai" ? (
                <SearchView
                  onStartDraftFromArticle={handleStartDraftFromArticle}
                  practiceMode={practiceMode}
                  onAdvancePracticeStep={handleAdvancePracticeStep}
                  showQuickOverview={true}
                />
              ) : (
                <DepartmentGrid onSelectArticleForDraft={handleStartDraftFromArticle} />
              )}
            </div>
          )}

          {/* REVISE MENU */}
          {activeMenu === "revise" && (
            <>
              {reviseSubTab === "draft" && (
                <DraftEditorView
                  selectedRegId={selectedRegId}
                  selectedArticleId={selectedArticleId}
                  onSelectRegAndArticle={(regId, artId) => {
                    setSelectedRegId(regId);
                    setSelectedArticleId(artId);
                  }}
                  practiceMode={practiceMode}
                  onAdvancePracticeStep={handleAdvancePracticeStep}
                  onGoToProcedure={() => setReviseSubTab("procedure")}
                />
              )}
              {reviseSubTab === "procedure" && (
                <ProcedureView
                  practiceMode={practiceMode}
                  onStartPractice={handleStartPractice}
                  onFinishPractice={handleFinishPractice}
                />
              )}
              {reviseSubTab === "history" && <HistoryView />}
            </>
          )}

          {/* GUIDE MENU */}
          {activeMenu === "guide" && (
            <GuideView
              onStartPractice={handleStartPractice}
              onOpenGlossary={() => setGlossaryOpen(true)}
              onGoToSearch={() => {
                setActiveMenu("search");
                setSearchSubTab("ai");
              }}
              onGoToDraft={() => {
                setActiveMenu("revise");
                setReviseSubTab("draft");
              }}
            />
          )}

          {/* TEST MENU */}
          {activeMenu === "test" && (
            <div className="max-w-[1000px] mx-auto">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#1D4ED8] text-xs font-bold">
                  <FlaskConical className="w-3.5 h-3.5" />
                  TEST MENU
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  테스트용 상단 메뉴 화면입니다
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  상단 네비게이션 바의 <strong>테스트</strong> 항목이 정상적으로 연결되었습니다. 이 영역에 원하는 새로운 기능이나 화면을 자유롭게 구성할 수 있습니다.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <GlossaryDrawer open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
      <AdminModal open={adminOpen} onClose={() => setAdminOpen(false)} />
    </div>
  );
}

function SubmenuButton({
  active,
  onClick,
  icon: Icon,
  label,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all whitespace-nowrap lg:whitespace-normal cursor-pointer ${
        active
          ? "bg-blue-50/90 text-[#1D4ED8] shadow-[inset_0_0_0_1px_rgba(29,78,216,0.16)]"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
          active
            ? "bg-[#1D4ED8] text-white"
            : "bg-slate-100 text-slate-500 group-hover:bg-slate-200/70"
        }`}
      >
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div className="min-w-0">
        <div className={`text-[14.5px] font-bold leading-snug ${active ? "text-[#1D4ED8]" : "text-slate-800"}`}>
          {label}
        </div>
        <div className="text-[12px] text-slate-400 mt-0.5 hidden lg:block leading-snug">{desc}</div>
      </div>
    </button>
  );
}

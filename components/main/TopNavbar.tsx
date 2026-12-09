"use client";

import {
  ShieldCheck,
  Search,
  FileEdit,
  HelpCircle,
  FlaskConical,
  BookOpen,
  Settings,
} from "lucide-react";
import type { TopMenu } from "@/lib/types";

export type NavMenuKey = TopMenu | "test";

interface TopNavbarProps {
  activeMenu: NavMenuKey;
  onSelectMenu: (menu: NavMenuKey) => void;
  onOpenGlossary: () => void;
  onOpenAdmin: () => void;
}

const TOP_MENUS: {
  id: Exclude<NavMenuKey, "home">;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "search", label: "사규검색", sublabel: "AI 검색 · 부서별 조회", icon: Search },
  { id: "revise", label: "사규개정하기", sublabel: "신구대조표 · 절차 · 이력", icon: FileEdit },
  { id: "guide", label: "사용안내", sublabel: "초보자 가이드 · 연습", icon: HelpCircle },
  { id: "test", label: "테스트", sublabel: "기능 확인용 테스트 메뉴", icon: FlaskConical },
];

export function TopNavbar({
  activeMenu,
  onSelectMenu,
  onOpenGlossary,
  onOpenAdmin,
}: TopNavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Brand Logo (Click -> First Main Dashboard) + 3 Top Menus */}
        <div className="flex flex-wrap items-center gap-5 lg:gap-9 min-w-0">
          <button
            type="button"
            onClick={() => onSelectMenu("home")}
            className="flex items-center gap-3 text-left group cursor-pointer shrink-0"
            title="첫 메인 화면(대시보드)으로 이동"
          >
            <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shadow-sm shadow-blue-700/20 group-hover:bg-[#1E40AF] transition-colors">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[17px] font-extrabold tracking-tight text-slate-900 group-hover:text-[#1D4ED8] transition-colors leading-tight">
                사규통합 도우미
              </div>
              <div className="text-[12px] text-slate-500 hidden sm:block mt-0.5">
                공공기관 사규 원스톱 플랫폼
              </div>
            </div>
          </button>

          {/* 3 Main Top Menus (Larger 2-line readable layout) */}
          <nav aria-label="상단 주 메뉴" className="flex flex-wrap items-center gap-2">
            {TOP_MENUS.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectMenu(item.id)}
                  className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl text-left transition-all cursor-pointer ${
                    isActive
                      ? "bg-blue-50 text-[#1D4ED8] shadow-[inset_0_0_0_1.5px_rgba(29,78,216,0.22)]"
                      : "text-slate-700 hover:bg-slate-100/80 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#1D4ED8]" : "text-slate-500"}`} />
                  <div>
                    <div className="text-[15px] font-bold leading-snug">{item.label}</div>
                    <div className="text-[11px] text-slate-400 hidden md:block leading-tight">
                      {item.sublabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Glossary Button + Admin Mode Gear Icon Only */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGlossary}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-blue-50/40 text-slate-700 text-[14px] font-bold inline-flex items-center gap-2 transition-all cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
            <span>용어 사전</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="관리자 모드"
            title="관리자 모드"
            className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}

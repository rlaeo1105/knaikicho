export interface FeatureAreaOption {
  id: string;
  koreanLabel: string;
  targetDir: string;
}

export const FEATURE_AREAS: FeatureAreaOption[] = [
  { id: "main-ui", koreanLabel: "🏠 메인 대시보드 · 공통 화면", targetDir: "components/main/" },
  { id: "search-ui", koreanLabel: "🔍 사규검색 화면 (상단메뉴 1)", targetDir: "components/search/" },
  { id: "revise-ui", koreanLabel: "📝 사규개정하기 화면 (상단메뉴 2)", targetDir: "components/revise/" },
  { id: "guide-ui", koreanLabel: "❓ 사용안내 화면 (상단메뉴 3)", targetDir: "components/guide/" },
  { id: "admin-ui", koreanLabel: "⚙️ 관리자 모드 기능", targetDir: "components/admin/" },
  { id: "alio-api", koreanLabel: "🌐 알리오(ALIO) 공시 연동 API", targetDir: "app/api/alio/" },
  { id: "search-api", koreanLabel: "🤖 AI 사규 검색 API", targetDir: "app/api/search/" },
  { id: "reason-api", koreanLabel: "✨ AI 개정사유 추천 API", targetDir: "app/api/reason/" },
  { id: "upload-api", koreanLabel: "📤 사규 파일 업로드 API", targetDir: "app/api/regulations/" },
  { id: "admin-api", koreanLabel: "🛡️ 관리자 점검 · 패치 API", targetDir: "app/api/admin/" },
  { id: "core-lib", koreanLabel: "🧠 핵심 로직 · Word/Diff 유틸", targetDir: "lib/" },
  { id: "data-store", koreanLabel: "📂 사규 · 용어 데이터", targetDir: "data/" },
  { id: "app-root", koreanLabel: "🚀 메인 페이지 · 레이아웃", targetDir: "app/" },
];

export function getKoreanFeatureLabel(relPath: string): string {
  const norm = relPath.replace(/\\/g, "/");
  if (norm === "components/main/TopNavbar.tsx") return "🏠 메인 · 상단 네비게이션";
  if (norm === "components/main/DepartmentGrid.tsx") return "🏠 메인 · 9개 운용부서 현황";
  if (norm === "components/main/RecentRevisionsSection.tsx") return "🏠 메인 · 최근 개정 사규";
  if (norm === "components/main/GlossaryDrawer.tsx") return "🏠 메인 · 사규 용어 사전";
  if (norm.startsWith("components/main/")) return "🏠 메인 대시보드 · 공통 화면";

  if (norm.startsWith("components/search/")) return "🔍 사규검색 · AI 검색 화면";

  if (
    norm === "components/revise/DraftEditorView.tsx" ||
    norm === "components/revise/ShinguOutputPanel.tsx" ||
    norm === "components/revise/CrossReferenceModal.tsx"
  ) {
    return "📝 사규개정하기 · 신구대조표 작성";
  }
  if (norm === "components/revise/ProcedureView.tsx" || norm === "lib/procedure.ts") {
    return "📝 사규개정하기 · 개정 절차 예행연습";
  }
  if (norm === "components/revise/HistoryView.tsx") {
    return "📝 사규개정하기 · 개정 히스토리";
  }
  if (norm.startsWith("components/revise/")) return "📝 사규개정하기 화면";

  if (norm.startsWith("components/guide/")) return "❓ 사용안내 · 초보자 가이드";
  if (norm.startsWith("components/admin/")) return "⚙️ 관리자 모드 기능";

  if (norm.startsWith("app/api/alio/")) return "🌐 알리오(ALIO) 공시 연동 API";
  if (norm.startsWith("app/api/search/")) return "🤖 AI 사규 검색 API";
  if (norm.startsWith("app/api/reason/")) return "✨ AI 개정사유 추천 API";
  if (norm.startsWith("app/api/regulations/")) return "📤 사규 파일 업로드 API";
  if (norm.startsWith("app/api/admin/")) return "🛡️ 관리자 점검 · 패치 API";
  if (norm === "lib/docxExport.ts" || norm === "lib/diff.ts") return "📄 Word · Diff 출력 엔진";
  if (norm === "lib/rag.ts" || norm === "lib/ai.ts") return "🤖 AI 검색 · RAG 엔진";
  if (norm === "lib/regulationParser.ts" || norm === "lib/uploadedStore.ts") return "📂 사규 파싱 · 저장소";
  if (norm === "lib/patchManager.ts") return "🛡️ 패치 검증 · 백업 엔진";
  if (norm.startsWith("lib/")) return "🧠 공통 타입 · 유틸";
  if (norm.startsWith("data/")) return "📂 사규 · 용어 데이터";
  if (norm.startsWith("app/")) return "🚀 메인 페이지 · 레이아웃";
  return "📦 기타 모듈";
}

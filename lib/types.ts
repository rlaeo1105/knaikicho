export type NavTab = "search" | "draft" | "procedure" | "history";

export type TopMenu = "home" | "search" | "revise" | "guide" | "test";
export type SearchSubTab = "ai" | "departments";
export type ReviseSubTab = "draft" | "procedure" | "history";
export type GuideSubTab = "overview" | "practice" | "glossary";

export interface CrossReference {
  targetRegId: string;
  targetRegName: string;
  targetArticleNumber: string;
  targetArticleTitle: string;
  relationNote: string;
  excerpt: string;
}

export interface Article {
  id: string;
  number: string; // e.g., "제12조"
  title: string; // e.g., "국내 출장 여비"
  content: string; // 현행 조문 전체 텍스트
  keywords: string[];
  crossReferences?: CrossReference[]; // 이 조문을 인용하거나 연계 확인이 필요한 타 사규
}

export interface RevisionArticleSnapshot {
  articleId: string;
  articleNumber: string;
  articleTitle: string;
  pastContent: string;
}

export interface RevisionHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  revisionNumber: string; // e.g., "제14차 일부개정"
  type: "일부개정" | "전부개정" | "제정";
  summary: string;
  reason: string;
  department: string;
  boardApproved: boolean;
  snapshots: RevisionArticleSnapshot[];
}

export interface Regulation {
  id: string;
  name: string;
  category: string;
  department: string;
  enactedDate: string;
  lastRevisedDate: string;
  summary: string;
  articles: Article[];
  history: RevisionHistoryEntry[];
}

export interface ComparisonRow {
  item: string;
  ourCompany: string;
  parentCompany: string;
  civilServant: string;
  basis: string;
  regId: string;
  articleId: string;
}

export interface ComparisonTableData {
  id: string;
  title: string;
  subtitle: string;
  keywords: string[];
  primaryRegId: string;
  primaryArticleId: string;
  rows: ComparisonRow[];
}

export interface RegulationsDataset {
  regulations: Regulation[];
  comparisons: ComparisonTableData[];
}

export interface GlossaryItem {
  id: string;
  term: string;
  category: "개정 방식" | "조문 체계" | "신구대조표 표기" | "개정 절차";
  shortDefinition: string;
  detail: string;
  example: string;
  tip?: string;
}

export interface SearchArticleHit {
  regulation: Regulation;
  article: Article;
  score: number;
  matchedTerms: string[];
}

export interface SearchSourceCitation {
  organization: string;
  regulationName: string;
  articleRef: string;
  excerpt: string;
  regId?: string | null;
  articleId?: string | null;
}

export interface SearchResult {
  query: string;
  mode: "gemini-rag" | "fallback";
  model?: string;
  fallbackMessage?: string;
  answerSummary: string;
  comparison?: ComparisonTableData;
  sources: SearchSourceCitation[];
  articleHits: SearchArticleHit[];
  suggestedAction?: {
    label: string;
    regId: string;
    articleId: string;
  };
}

export interface PracticeModeState {
  active: boolean;
  step: 1 | 2 | 3; // 1: 검색, 2: 신구대조표 작성, 3: 절차 확인
}

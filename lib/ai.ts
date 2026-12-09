import datasetJson from "@/data/regulations.json";
import type {
  ComparisonTableData,
  Regulation,
  RegulationsDataset,
  SearchArticleHit,
  SearchResult,
  SearchSourceCitation,
} from "@/lib/types";
import type { RagApiStructuredPayload } from "@/app/api/search/route";

const dataset = datasetJson as RegulationsDataset;

export const RECOMMENDED_QUERIES = [
  "우리 회사·공사·공무원 복리후생 비교표 만들어줘",
  "국내 출장비 지급 기준 알려줘",
  "연차휴가 저축 및 사용 규정 찾아줘",
] as const;

export function getAllRegulations(): Regulation[] {
  return dataset.regulations;
}

export function getRegulationById(regId: string): Regulation | undefined {
  return dataset.regulations.find((r) => r.id === regId);
}

export function getArticleById(regId: string, articleId: string) {
  const reg = getRegulationById(regId);
  const article = reg?.articles.find((a) => a.id === articleId);
  return { regulation: reg, article };
}

function tokenizeQuery(query: string): string[] {
  const cleaned = query
    .replace(/[·.,?!()\[\]"']/g, " ")
    .replace(/(알려줘|찾아줘|만들어줘|보여줘|어떻게|되나요|기준|규정|해줘|있나요)/g, " ")
    .trim();

  return cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function findMatchingComparison(query: string): ComparisonTableData | undefined {
  const lower = query.toLowerCase();
  const wantsComparison =
    lower.includes("비교") ||
    lower.includes("공사") ||
    lower.includes("모회사") ||
    lower.includes("공무원") ||
    lower.includes("타기관");

  let best: { table: ComparisonTableData; score: number } | null = null;
  for (const comp of dataset.comparisons) {
    let score = 0;
    for (const kw of comp.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += 2;
      }
    }
    if (wantsComparison && score > 0) {
      score += 3;
    }
    if (score >= 4 && (!best || score > best.score)) {
      best = { table: comp, score };
    }
  }
  return best?.table;
}

function findLocalArticleHits(trimmed: string): SearchArticleHit[] {
  const tokens = tokenizeQuery(trimmed);
  const hits: SearchArticleHit[] = [];

  for (const reg of dataset.regulations) {
    for (const article of reg.articles) {
      let score = 0;
      const matchedTerms: string[] = [];

      const regNameLower = reg.name.toLowerCase();
      const titleLower = article.title.toLowerCase();
      const contentLower = article.content.toLowerCase();

      if (trimmed.includes(reg.name)) {
        score += 6;
        matchedTerms.push(reg.name);
      }

      for (const kw of article.keywords) {
        if (trimmed.toLowerCase().includes(kw.toLowerCase())) {
          score += 5;
          if (!matchedTerms.includes(kw)) matchedTerms.push(kw);
        }
      }

      for (const token of tokens) {
        const t = token.toLowerCase();
        if (regNameLower.includes(t)) {
          score += 4;
          if (!matchedTerms.includes(token)) matchedTerms.push(token);
        }
        if (titleLower.includes(t)) {
          score += 5;
          if (!matchedTerms.includes(token)) matchedTerms.push(token);
        }
        if (contentLower.includes(t)) {
          score += 2;
          if (!matchedTerms.includes(token)) matchedTerms.push(token);
        }
      }

      if (score > 0) {
        hits.push({
          regulation: reg,
          article,
          score,
          matchedTerms: matchedTerms.slice(0, 4),
        });
      }
    }
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, 4);
}

/**
 * 기존 1단계 샘플 데이터 기반 폴백 검색 엔진
 * GEMINI_API_KEY가 없거나 API 호출 실패 시 자연스럽게 동작합니다.
 */
function runLocalFallbackSearch(trimmed: string, fallbackMessage?: string): SearchResult {
  const comparison = findMatchingComparison(trimmed);
  const topHits = findLocalArticleHits(trimmed);

  const sources: SearchSourceCitation[] = topHits.map(({ regulation, article }) => ({
    organization: "우리 회사",
    regulationName: regulation.name,
    articleRef: `${article.number} (${article.title})`,
    excerpt: article.content.split("\n")[0] ?? article.content,
    regId: regulation.id,
    articleId: article.id,
  }));

  let answerSummary = "";
  if (comparison && topHits.length > 0) {
    const primary = topHits[0];
    answerSummary = `요청하신 「${trimmed}」에 대해 우리 회사 현행 사규(출처: 우리 회사, ${primary.regulation.name}, ${primary.article.number})와 모회사(공사)·공무원 기준을 비교 정리했습니다. 하단의 근거 조문에서 바로 개정안 작성을 시작할 수 있습니다.`;
  } else if (topHits.length > 0) {
    const primary = topHits[0];
    answerSummary = `현행 사규(출처: 우리 회사, ${primary.regulation.name}, ${primary.article.number}) 등 총 ${topHits.length}건의 관련 조문을 찾았습니다. 조문 내용을 확인하고 필요 시 바로 신구대조표 작성을 시작해 보세요.`;
  } else {
    answerSummary = `등록된 사규에서 관련 근거를 찾을 수 없습니다. '복리후생', '출장비', '연차휴가', '특별채용', '수의계약' 등의 키워드로 다시 검색해 보세요.`;
  }

  const primaryActionTarget = comparison
    ? {
        label: "이 규정으로 바로 개정안 만들기",
        regId: comparison.primaryRegId,
        articleId: comparison.primaryArticleId,
      }
    : topHits[0]
      ? {
          label: `${topHits[0].regulation.name} ${topHits[0].article.number}로 바로 개정안 만들기`,
          regId: topHits[0].regulation.id,
          articleId: topHits[0].article.id,
        }
      : undefined;

  return {
    query: trimmed,
    mode: "fallback",
    fallbackMessage,
    answerSummary,
    comparison,
    sources,
    articleHits: topHits,
    suggestedAction: primaryActionTarget,
  };
}

/**
 * 실제 AI 사규 검색 엔트리포인트
 * 1) 서버 사이드 /api/search (Gemini API + RAG) 호출
 * 2) API 키 미설정 또는 오류 시 기존 샘플 데이터 기반 폴백 모드로 자동 전환
 */
export async function searchRegulationsAI(query: string): Promise<SearchResult> {
  const trimmed = query.trim();

  try {
    const response = await fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: trimmed }),
    });

    if (!response.ok) {
      return runLocalFallbackSearch(
        trimmed,
        `서버 응답 오류(HTTP ${response.status})로 로컬 샘플 폴백 모드로 동작했습니다.`
      );
    }

    const payload = (await response.json()) as {
      fallback?: boolean;
      mode?: "gemini-rag";
      model?: string;
      message?: string;
      data?: RagApiStructuredPayload;
    };

    if (payload.fallback || !payload.data) {
      // 스켈레톤 로딩 UI가 자연스럽게 인지되도록 짧은 지연 후 폴백 결과 반환
      await new Promise((resolve) => setTimeout(resolve, 260));
      return runLocalFallbackSearch(trimmed, payload.message);
    }

    const rag = payload.data;
    const localHits = findLocalArticleHits(trimmed);

    // Resolve primary related regulation/article for the "이 규정으로 바로 개정안 만들기" button
    let resolvedRegId = rag.relatedRegulationId ?? undefined;
    let resolvedArticleId = rag.relatedArticleId ?? undefined;

    if (resolvedRegId) {
      const reg = getRegulationById(resolvedRegId);
      if (reg) {
        const validArt = reg.articles.find((a) => a.id === resolvedArticleId);
        resolvedArticleId = validArt ? validArt.id : reg.articles[0]?.id;
      } else {
        resolvedRegId = undefined;
        resolvedArticleId = undefined;
      }
    }

    if (!resolvedRegId && localHits[0]) {
      resolvedRegId = localHits[0].regulation.id;
      resolvedArticleId = localHits[0].article.id;
    }

    const mappedComparison: ComparisonTableData | undefined = rag.comparisonTable
      ? {
          id: "rag-comparison",
          title: rag.comparisonTable.title,
          subtitle: rag.comparisonTable.subtitle,
          keywords: [],
          primaryRegId: resolvedRegId ?? dataset.regulations[0].id,
          primaryArticleId: resolvedArticleId ?? dataset.regulations[0].articles[0].id,
          rows: rag.comparisonTable.rows.map((r) => {
            const fallbackReg = resolvedRegId ?? dataset.regulations[0].id;
            const fallbackArt =
              resolvedArticleId ??
              getRegulationById(fallbackReg)?.articles[0]?.id ??
              dataset.regulations[0].articles[0].id;
            return {
              item: r.item,
              ourCompany: r.ourCompany,
              parentCompany: r.parentCompany,
              civilServant: r.civilServant,
              basis: r.basis,
              regId: r.regId && getRegulationById(r.regId) ? r.regId : fallbackReg,
              articleId:
                r.regId && r.articleId && getArticleById(r.regId, r.articleId).article
                  ? r.articleId
                  : fallbackArt,
            };
          }),
        }
      : undefined;

    const targetReg = resolvedRegId ? getRegulationById(resolvedRegId) : undefined;
    const targetArt =
      resolvedRegId && resolvedArticleId
        ? getArticleById(resolvedRegId, resolvedArticleId).article
        : undefined;

    return {
      query: trimmed,
      mode: "gemini-rag",
      model: payload.model,
      answerSummary: rag.summary,
      comparison: mappedComparison,
      sources: rag.sources,
      articleHits: localHits,
      suggestedAction:
        targetReg && targetArt
          ? {
              label: `${targetReg.name} ${targetArt.number}로 바로 개정안 만들기`,
              regId: targetReg.id,
              articleId: targetArt.id,
            }
          : undefined,
    };
  } catch {
    return runLocalFallbackSearch(
      trimmed,
      "네트워크 또는 API 연결 오류로 로컬 샘플 폴백 모드로 동작했습니다."
    );
  }
}

import { NextResponse } from "next/server";
import { buildRagContext } from "@/lib/rag";

export const runtime = "nodejs";

export interface RagSourceItem {
  organization: string; // 기관명 (예: 우리 회사, 모회사(공사), 공무원)
  regulationName: string; // 규정명 (예: 복리후생규정)
  articleRef: string; // 조항 (예: 제10조 제2항)
  excerpt: string; // 근거 요약/원문 발췌
  regId?: string | null; // 우리 회사 사규 ID (개정안 바로가기 연동용)
  articleId?: string | null; // 우리 회사 조문 ID
}

export interface RagComparisonRow {
  item: string;
  ourCompany: string;
  parentCompany: string;
  civilServant: string;
  basis: string;
  regId?: string | null;
  articleId?: string | null;
}

export interface RagComparisonTable {
  title: string;
  subtitle: string;
  rows: RagComparisonRow[];
}

export interface RagApiStructuredPayload {
  summary: string;
  comparisonTable: RagComparisonTable | null;
  sources: RagSourceItem[];
  relatedRegulationId: string | null;
  relatedArticleId?: string | null;
}

const SYSTEM_INSTRUCTION = `당신은 공공기관 현업 실무자를 돕는 「사규통합 도우미」 AI 검색 엔진입니다.
반드시 아래 규칙을 엄격하게 준수하여 JSON으로만 응답하세요.

[필수 준수 규칙]
1. **근거 기반 답변 (환각 금지):** 반드시 제공된 [사규 컨텍스트] 안에 있는 내용에 근거해서만 답변하세요. 컨텍스트에 없는 수치, 조문, 제도, 타기관 기준은 절대 추측하거나 지어내지 말고, 관련 근거가 없다면 summary에 반드시 "등록된 사규에서 관련 근거를 찾을 수 없습니다."라고 명시하세요.
2. **출처 필수 표기:** 근거가 있는 모든 답변에는 반드시 출처(기관명, 규정명, 제O조 제O항)를 summary 본문과 sources 배열 모두에 명확히 포함하세요.
3. **비교표 자동 구성:** 사용자 질문에 '비교', '비교표', '타기관', '공사', '모회사', '공무원' 등 기관 간 비교 요청이 포함된 경우, comparisonTable 필드에 항목/우리 회사/모회사(공사)/공무원/근거 조항을 정리한 표 데이터를 채워 반환하세요. 비교 요청이 아니거나 비교할 타기관 근거가 전혀 없는 경우 comparisonTable은 null로 반환하세요.
4. **개정안 바로가기 연동:** 질문과 가장 밀접한 우리 회사 사규의 규정ID(예: "reg-welfare", "reg-travel", "reg-employment", "reg-hr", "reg-contract")를 relatedRegulationId에, 해당 조문ID(예: "welfare-10", "travel-12")를 relatedArticleId에 컨텍스트의 실제 ID 그대로 넣어주세요. 해당하는 우리 회사 규정이 없으면 null을 반환하세요.

[응답 JSON 스키마]
{
  "summary": "질문에 대한 명확한 답변 요약 (출처: 기관명, 규정명, 제O조 제O항 포함. 근거 없을 시 '등록된 사규에서 관련 근거를 찾을 수 없습니다.' 명시)",
  "comparisonTable": {
    "title": "비교표 제목",
    "subtitle": "비교 기준 안내",
    "rows": [
      {
        "item": "비교 항목",
        "ourCompany": "우리 회사 기준",
        "parentCompany": "모회사(공사) 기준 (컨텍스트에 없으면 '근거 없음')",
        "civilServant": "공무원 기준 (컨텍스트에 없으면 '근거 없음')",
        "basis": "근거 조항 (예: 복리후생규정 제14조 제1항)",
        "regId": "reg-welfare 또는 null",
        "articleId": "welfare-14 또는 null"
      }
    ]
  } | null,
  "sources": [
    {
      "organization": "기관명 (예: 우리 회사)",
      "regulationName": "규정명 (예: 여비규정)",
      "articleRef": "조항 (예: 제12조 제1항)",
      "excerpt": "컨텍스트 원문에서 발췌한 핵심 내용",
      "regId": "우리 회사 규정ID 또는 null",
      "articleId": "우리 회사 조문ID 또는 null"
    }
  ],
  "relatedRegulationId": "가장 관련 높은 우리 회사 규정ID 또는 null",
  "relatedArticleId": "가장 관련 높은 우리 회사 조문ID 또는 null"
}`;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { query?: string } | null;
    const query = body?.query?.trim();

    if (!query) {
      return NextResponse.json(
        { error: "검색 질의를 입력해 주세요." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json(
        {
          fallback: true,
          reason: "GEMINI_API_KEY_NOT_CONFIGURED",
          message: ".env.local에 GEMINI_API_KEY가 설정되지 않아 로컬 샘플 폴백 모드로 전환합니다.",
        },
        { status: 200 }
      );
    }

    const { contextText, rawFileCount } = buildRagContext();
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const userPrompt = `[사규 컨텍스트]
${contextText}

[사용자 질문]
${query}

위 [사규 컨텍스트]만을 근거로 지정된 JSON 스키마에 맞춰 응답하세요.`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => "");
      console.error("[/api/search] Gemini API error:", geminiRes.status, errText.slice(0, 300));
      return NextResponse.json(
        {
          fallback: true,
          reason: "GEMINI_API_ERROR",
          message: `Gemini API 호출 오류(HTTP ${geminiRes.status})로 로컬 폴백 모드로 전환합니다.`,
        },
        { status: 200 }
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        {
          fallback: true,
          reason: "EMPTY_RESPONSE",
          message: "Gemini 응답이 비어 있어 로컬 폴백 모드로 전환합니다.",
        },
        { status: 200 }
      );
    }

    // Parse JSON safely (strip accidental markdown fences if any)
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as RagApiStructuredPayload;

    return NextResponse.json({
      fallback: false,
      mode: "gemini-rag",
      model,
      rawFileCount,
      data: {
        summary: parsed.summary || "등록된 사규에서 관련 근거를 찾을 수 없습니다.",
        comparisonTable: parsed.comparisonTable ?? null,
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
        relatedRegulationId: parsed.relatedRegulationId ?? null,
        relatedArticleId: parsed.relatedArticleId ?? null,
      },
    });
  } catch (err) {
    console.error("[/api/search] Unexpected error:", err);
    return NextResponse.json(
      {
        fallback: true,
        reason: "UNEXPECTED_ERROR",
        message: "AI 검색 처리 중 오류가 발생하여 로컬 폴백 모드로 전환합니다.",
      },
      { status: 200 }
    );
  }
}

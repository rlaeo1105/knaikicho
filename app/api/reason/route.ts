import { NextResponse } from "next/server";
import { computeArticleDiff } from "@/lib/diff";

export const runtime = "nodejs";

interface ReasonRequestBody {
  regulationName?: string;
  articleNumber?: string;
  articleTitle?: string;
  originalText?: string;
  revisedText?: string;
}

/**
 * GEMINI_API_KEY가 없거나 API 호출 실패 시, 변경점을 분석해
 * 공공기관 공문서 스타일의 1~2줄 개정사유를 생성하는 지능형 폴백 엔진
 */
function buildSmartFallbackReason(params: {
  regulationName: string;
  articleNumber: string;
  articleTitle: string;
  originalText: string;
  revisedText: string;
}): string {
  const { regulationName, articleNumber, articleTitle, originalText, revisedText } = params;
  const diff = computeArticleDiff(originalText, revisedText);

  if (!diff.hasChanges) {
    return "현행 조문 대비 변경된 내용이 없습니다. 개정안을 수정한 뒤 다시 추천받아 주세요.";
  }

  const combined = `${regulationName} ${articleTitle} ${diff.addedSnippets.join(" ")} ${diff.removedSnippets.join(" ")}`;

  // 도메인별 공문서 스타일 문구 매칭
  if (/(출장|여비|숙박비|일비|식비)/.test(combined)) {
    return `최근 물가 상승 및 공무원 여비 규정 등 타기관 형평성을 고려한 ${articleTitle} 현실화 및 실비 정산 합리화`;
  }
  if (/(경조|출산|결혼|복지포인트|건강검진|복리후생)/.test(combined)) {
    return `저출산 대응·직원 사기 진작 및 모회사(공사) 등 유관기관과의 형평성 제고를 위한 ${articleTitle} 현실화`;
  }
  if (/(연차|휴가|저축|안식휴가|근로시간)/.test(combined)) {
    return `임직원의 일·가정 양립 지원 및 장기 리프레시 휴가 사용 활성화를 위한 ${articleTitle} 제도 개선`;
  }
  if (/(채용|경력|특별채용|인사위원회|승진)/.test(combined)) {
    return `우수 전문인력 확보 및 채용·인사 절차의 공정성·투명성 강화를 위한 ${articleNumber}(${articleTitle}) 정비`;
  }
  if (/(수의계약|계약|입찰|견적)/.test(combined)) {
    return `계약 업무의 투명성 제고 및 부패 유발 요인 사전 차단을 위한 ${articleNumber}(${articleTitle}) 기준 보완`;
  }

  const removedSample = diff.removedSnippets.slice(0, 2).join(", ");
  const addedSample = diff.addedSnippets.slice(0, 2).join(", ");

  if (removedSample && addedSample) {
    return `업무 환경 변화 반영 및 타기관 형평성 제고를 위한 ${articleNumber}(${articleTitle}) 기준 현실화('${removedSample}' → '${addedSample}' 등 정비)`;
  }
  if (addedSample) {
    return `제도 운영상 미비점 보완 및 명확한 업무 기준 마련을 위한 ${articleNumber}(${articleTitle}) 세부 조항 신설`;
  }
  return `현행 규정의 중복·불필요 문구 정비 및 가독성 제고를 위한 ${articleNumber}(${articleTitle}) 일부 개정`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as ReasonRequestBody | null;
    const regulationName = body?.regulationName?.trim() || "사규";
    const articleNumber = body?.articleNumber?.trim() || "";
    const articleTitle = body?.articleTitle?.trim() || "";
    const originalText = body?.originalText ?? "";
    const revisedText = body?.revisedText ?? "";

    if (!originalText.trim() || !revisedText.trim()) {
      return NextResponse.json(
        { error: "현행 조문과 개정안 텍스트가 모두 필요합니다." },
        { status: 400 }
      );
    }

    const diff = computeArticleDiff(originalText, revisedText);
    if (!diff.hasChanges) {
      return NextResponse.json({
        mode: "no-change",
        reason: "현행 조문 대비 변경된 내용이 없습니다. 개정안을 먼저 수정해 주세요.",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json({
        mode: "fallback",
        reason: buildSmartFallbackReason({
          regulationName,
          articleNumber,
          articleTitle,
          originalText,
          revisedText,
        }),
      });
    }

    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = `당신은 공공기관 사규 개정 기안문을 작성하는 베테랑 기획·법무 실무자입니다.
아래 [현행 조문]과 [개정안]의 차이를 분석하여, 신·구조문대비표의 '개정사유' 칸에 바로 넣을 수 있는 공공기관 공문서 스타일의 개정사유를 **간결한 1~2줄(명사형 종결, 예: "~기준 현실화 및 타기관 형평성 제고")**로 작성하세요.
불필요한 인사말, 따옴표, 번호, 마크다운 없이 개정사유 본문만 출력하세요.

[대상 사규] ${regulationName} ${articleNumber}(${articleTitle})
[현행 조문]
${originalText}

[개정안]
${revisedText}`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 160,
        },
      }),
    });

    if (!geminiRes.ok) {
      return NextResponse.json({
        mode: "fallback",
        reason: buildSmartFallbackReason({
          regulationName,
          articleNumber,
          articleTitle,
          originalText,
          revisedText,
        }),
      });
    }

    const json = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const generated = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!generated) {
      return NextResponse.json({
        mode: "fallback",
        reason: buildSmartFallbackReason({
          regulationName,
          articleNumber,
          articleTitle,
          originalText,
          revisedText,
        }),
      });
    }

    return NextResponse.json({
      mode: "gemini",
      reason: generated.replace(/^["'「]|["'」]$/g, "").trim(),
    });
  } catch {
    return NextResponse.json({
      mode: "fallback",
      reason: "업무 환경 변화 반영 및 현행 규정 운영상 미비점 보완을 위한 조문 정비",
    });
  }
}

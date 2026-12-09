import { NextResponse } from "next/server";
import {
  extractTextFromBuffer,
  parseArticlesFromText,
} from "@/lib/regulationParser";
import {
  readUploadedRegulations,
  upsertUploadedRegulation,
  type UploadedRegulationRecord,
} from "@/lib/uploadedStore";
import { fetchAlioRuleList } from "@/app/api/alio/alioClient";
import {
  ensureAlioBackgroundScheduler,
  syncSingleAlioRuleBySeq,
} from "@/app/api/alio/autoSyncEngine";

export const runtime = "nodejs";

function isBlockedInternalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "::1" || h.endsWith(".local")) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

interface AlioAgencyPreset {
  agencyId: string;
  agencyName: string;
  searchKeyword: string;
  category: string;
  regulationName: string;
  fallbackText: string;
}

const ALIO_AGENCY_PRESETS: AlioAgencyPreset[] = [
  {
    agencyId: "korail",
    agencyName: "한국철도공사",
    searchKeyword: "한국철도공사",
    category: "준시장형 공기업 (SOC)",
    regulationName: "한국철도공사 복리후생 및 여비 기준 (알리오 공시)",
    fallbackText: `제1조(목적) 한국철도공사 알리오 경영공시 자료에 따른 복리후생 및 국내출장 여비 지급 기준이다.
제10조(선택적 복지제도) 임직원에게 연간 140만원(1,400포인트)을 기본 배정한다.
제15조(국내출장 여비) 일비 25,000원, 식비 25,000원, 숙박비 상한(서울 10만원/광역시 8만원/기타 7만원)을 지급한다.`,
  },
  {
    agencyId: "kto",
    agencyName: "한국관광공사",
    searchKeyword: "한국관광공사",
    category: "준정부기관 (위탁집행형)",
    regulationName: "한국관광공사 복리후생 및 여비 기준 (알리오 공시)",
    fallbackText: `제1조(목적) 한국관광공사 알리오 경영공시 자료에 따른 복리후생 및 여비 기준이다.
제11조(맞춤형 복지포인트) 임직원에게 연간 110만원을 기본 배정한다.`,
  },
  {
    agencyId: "airport",
    agencyName: "인천국제공항공사",
    searchKeyword: "인천국제공항공사",
    category: "시장형 공기업",
    regulationName: "인천국제공항공사 복리후생 기준 (알리오 공시)",
    fallbackText: `제1조(목적) 인천국제공항공사 알리오 경영공시 자료에 따른 복리후생 기준이다.
제9조(선택적 복지포인트) 임직원 1인당 연간 150만원 상당의 복지포인트를 기본 배정한다.`,
  },
  {
    agencyId: "ex",
    agencyName: "한국도로공사",
    searchKeyword: "한국도로공사",
    category: "시장형 공기업",
    regulationName: "한국도로공사 여비 및 복리후생 기준 (알리오 공시)",
    fallbackText: `제1조(목적) 한국도로공사 알리오 경영공시 자료에 따른 여비 및 경조 지원 기준이다.
제10조(국내출장 여비) 일비 25,000원, 식비 25,000원, 숙박비 실비 상한을 지급한다.`,
  },
];

export async function GET() {
  ensureAlioBackgroundScheduler();
  const apiKeyConfigured = Boolean(process.env.DATA_GO_KR_API_KEY?.trim());
  const syncedAlioRecords = readUploadedRegulations().filter(
    (r) => r.sourceType === "alio"
  );

  return NextResponse.json({
    apiKeyConfigured,
    presets: ALIO_AGENCY_PRESETS.map((p) => ({
      agencyId: p.agencyId,
      agencyName: p.agencyName,
      category: p.category,
      regulationName: p.regulationName,
    })),
    syncedRecords: syncedAlioRecords.map((r) => ({
      id: r.id,
      name: r.name,
      organization: r.organization,
      alioUrl: r.alioUrl,
      uploadedAt: r.uploadedAt,
      articleCount: r.articles.length,
    })),
  });
}

export async function POST(request: Request) {
  ensureAlioBackgroundScheduler();
  try {
    const body = (await request.json().catch(() => null)) as {
      mode?: "preset" | "url";
      agencyId?: string;
      agencyName?: string;
      category?: string;
      alioUrl?: string;
      organization?: string;
      regulationName?: string;
    } | null;

    if (!body) {
      return NextResponse.json({ error: "요청 본문이 비어 있습니다." }, { status: 400 });
    }

    // Mode 1: Direct ALIO URL fetch (PDF / HWPX / DOCX / TXT / HTML)
    if (body.mode === "url" && body.alioUrl?.trim()) {
      const targetUrl = body.alioUrl.trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
        return NextResponse.json(
          { error: "올바른 http:// 또는 https:// URL을 입력해 주세요." },
          { status: 400 }
        );
      }

      const parsedTarget = new URL(targetUrl);
      if (isBlockedInternalHost(parsedTarget.hostname)) {
        return NextResponse.json(
          { error: "보안 정책상 내부망(사설 IP/localhost) URL은 조회할 수 없습니다." },
          { status: 403 }
        );
      }

      // 알리오 내부규정 상세 URL(ruleDtl.do?seq=...)인 경우 공식 첨부파일 자동 추출
      const seqParam = parsedTarget.searchParams.get("seq");
      if (parsedTarget.hostname.endsWith("alio.go.kr") && seqParam) {
        const synced = await syncSingleAlioRuleBySeq(seqParam, "benchmark", "single");
        return NextResponse.json({
          success: true,
          syncMode: "alio-live-rule",
          record: {
            id: synced.record.id,
            name: synced.record.name,
            organization: synced.record.organization,
            alioUrl: synced.record.alioUrl,
            uploadedAt: synced.record.uploadedAt,
            articleCount: synced.record.articles.length,
          },
        });
      }

      const fetchRes = await fetch(targetUrl, {
        signal: AbortSignal.timeout(15_000),
        headers: { "User-Agent": "SagyuHelper/1.0" },
      });

      if (!fetchRes.ok) {
        return NextResponse.json(
          { error: `알리오 URL에서 문서를 가져오지 못했습니다 (HTTP ${fetchRes.status}).` },
          { status: 502 }
        );
      }

      const contentType = fetchRes.headers.get("content-type") || "";
      const guessedFileName = new URL(targetUrl).pathname.split("/").pop() || "alio.txt";
      const buf = Buffer.from(await fetchRes.arrayBuffer());

      let extractedText = "";
      if (/\.(pdf|hwpx|docx|txt|md|json)$/i.test(guessedFileName)) {
        extractedText = await extractTextFromBuffer(buf, guessedFileName);
      } else if (contentType.includes("pdf")) {
        extractedText = await extractTextFromBuffer(buf, "alio.pdf");
      } else {
        extractedText = buf
          .toString("utf-8")
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/[ \t]{2,}/g, " ")
          .trim();
      }

      if (!extractedText || extractedText.length < 10) {
        return NextResponse.json(
          { error: "URL 문서에서 본문 텍스트를 추출하지 못했습니다." },
          { status: 422 }
        );
      }

      const id = `alio-url-${Date.now()}`;
      const org = body.organization?.trim() || "알리오 공시 기관";
      const regName = body.regulationName?.trim() || `${org} 공시 규정`;
      const articles = parseArticlesFromText(extractedText, id);

      const record: UploadedRegulationRecord = {
        id,
        name: regName,
        organization: org,
        scope: "benchmark",
        sourceType: "alio",
        department: "타기관 비교(ALIO)",
        alioUrl: targetUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
        rawText: extractedText.slice(0, 25_000),
        articles,
      };

      upsertUploadedRegulation(record);

      return NextResponse.json({
        success: true,
        syncMode: "alio-url-fetch",
        record: {
          id: record.id,
          name: record.name,
          organization: record.organization,
          alioUrl: record.alioUrl,
          uploadedAt: record.uploadedAt,
          articleCount: record.articles.length,
        },
      });
    }

    // Mode 2: 기관별 알리오 최신 내부규정 실시간 수집 (실패 시 프리셋 폴백)
    const preset = ALIO_AGENCY_PRESETS.find((p) => p.agencyId === body.agencyId);
    const targetAgency = (
      body.agencyName ||
      preset?.searchKeyword ||
      preset?.agencyName ||
      ""
    )
      .replace(/\(주\)|\(코레일\)/g, "")
      .trim();

    if (!targetAgency) {
      return NextResponse.json(
        { error: "동기화할 공공기관을 선택하거나 기관명을 입력해 주세요." },
        { status: 400 }
      );
    }

    try {
      const liveList = await fetchAlioRuleList({
        searchType: "apbaNa",
        keyword: targetAgency,
        pageNo: 1,
      });

      if (liveList.items.length > 0) {
        // 해당 기관의 가장 최근 공시/개정된 사규 최대 2건을 실제 첨부파일에서 추출·등록
        let latestRecord: UploadedRegulationRecord | null = null;
        let totalArticles = 0;
        const targets = liveList.items.slice(0, 2);
        for (const item of targets) {
          const synced = await syncSingleAlioRuleBySeq(item.seq, "benchmark", "manual");
          if (!latestRecord) latestRecord = synced.record;
          totalArticles += synced.record.articles.length;
        }
        if (latestRecord) {
          return NextResponse.json({
            success: true,
            syncMode: "alio-live",
            syncedRuleCount: targets.length,
            record: {
              id: latestRecord.id,
              name:
                targets.length > 1
                  ? `${latestRecord.name} 외 ${targets.length - 1}건`
                  : latestRecord.name,
              organization: latestRecord.organization,
              alioUrl: latestRecord.alioUrl,
              uploadedAt: latestRecord.uploadedAt,
              articleCount: totalArticles,
            },
          });
        }
      }
    } catch {
      // 오프라인/타임아웃 시 프리셋 폴백 진행
    }

    const fallbackId = `alio-${preset?.agencyId || Date.now()}`;
    const fallbackRaw =
      preset?.fallbackText ||
      `제1조(목적) 알리오(ALIO)에 공시된 ${targetAgency}의 주요 복리후생 및 여비 운영 기준이다.`;
    const articles = parseArticlesFromText(fallbackRaw, fallbackId);

    const record: UploadedRegulationRecord = {
      id: fallbackId,
      name: preset?.regulationName || `${targetAgency} 공시 기준`,
      organization: body.agencyName?.trim() || targetAgency,
      scope: "benchmark",
      sourceType: "alio",
      department: body.category || preset?.category || "공공기관 (ALIO)",
      alioUrl: "https://www.alio.go.kr/occasional/ruleList.do",
      uploadedAt: new Date().toISOString().slice(0, 10),
      rawText: fallbackRaw,
      articles,
    };

    upsertUploadedRegulation(record);

    return NextResponse.json({
      success: true,
      syncMode: "alio-preset-fallback",
      record: {
        id: record.id,
        name: record.name,
        organization: record.organization,
        alioUrl: record.alioUrl,
        uploadedAt: record.uploadedAt,
        articleCount: record.articles.length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "알리오 연동 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

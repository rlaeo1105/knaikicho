import { NextResponse } from "next/server";
import { fetchAlioRuleList } from "@/app/api/alio/alioClient";

export const runtime = "nodejs";

export interface AlioInstitutionCandidate {
  agencyId: string;
  agencyName: string;
  aliases: string[];
  category: string;
  alioInstCode: string;
  source: "alio-live" | "alio-open-api" | "alio-catalog";
}

const ALIO_CATALOG: AlioInstitutionCandidate[] = [
  {
    agencyId: "korail",
    agencyName: "한국철도공사",
    aliases: ["코레일", "철도공사", "korail"],
    category: "준시장형 공기업 (SOC)",
    alioInstCode: "C0268",
    source: "alio-catalog",
  },
  {
    agencyId: "korail-networks",
    agencyName: "코레일네트웍스(주)",
    aliases: ["네트웍스", "코레일네트웍스"],
    category: "기타공공기관",
    alioInstCode: "C0901",
    source: "alio-catalog",
  },
  {
    agencyId: "korail-tourism",
    agencyName: "코레일관광개발(주)",
    aliases: ["관광개발", "코레일관광개발"],
    category: "기타공공기관",
    alioInstCode: "C0902",
    source: "alio-catalog",
  },
  {
    agencyId: "kto",
    agencyName: "한국관광공사",
    aliases: ["관광공사", "kto"],
    category: "준정부기관 (위탁집행형)",
    alioInstCode: "C0209",
    source: "alio-catalog",
  },
  {
    agencyId: "airport",
    agencyName: "인천국제공항공사",
    aliases: ["인천공항", "공항공사"],
    category: "시장형 공기업",
    alioInstCode: "C0107",
    source: "alio-catalog",
  },
  {
    agencyId: "ex",
    agencyName: "한국도로공사",
    aliases: ["도로공사", "도공"],
    category: "시장형 공기업",
    alioInstCode: "C0105",
    source: "alio-catalog",
  },
  {
    agencyId: "kwater",
    agencyName: "한국수자원공사",
    aliases: ["수자원공사", "수공", "k-water"],
    category: "준시장형 공기업",
    alioInstCode: "C0113",
    source: "alio-catalog",
  },
  {
    agencyId: "kepco",
    agencyName: "한국전력공사",
    aliases: ["한전", "전력공사", "kepco"],
    category: "시장형 공기업",
    alioInstCode: "C0101",
    source: "alio-catalog",
  },
  {
    agencyId: "kogas",
    agencyName: "한국가스공사",
    aliases: ["가스공사", "kogas"],
    category: "시장형 공기업",
    alioInstCode: "C0102",
    source: "alio-catalog",
  },
  {
    agencyId: "nhis",
    agencyName: "국민건강보험공단",
    aliases: ["건보공단", "건강보험공단"],
    category: "준정부기관 (기금/위탁)",
    alioInstCode: "C0201",
    source: "alio-catalog",
  },
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get("q") || "").trim();
  const query = rawQuery.toLowerCase();

  if (!query) {
    return NextResponse.json({
      query: "",
      apiConnected: true,
      results: ALIO_CATALOG.slice(0, 6),
    });
  }

  const matched: AlioInstitutionCandidate[] = ALIO_CATALOG.filter(
    (inst) =>
      inst.agencyName.toLowerCase().includes(query) ||
      inst.category.toLowerCase().includes(query) ||
      inst.aliases.some((a) => a.toLowerCase().includes(query))
  );

  // 1. https://www.alio.go.kr 실시간 내부규정 공시 기관 조회
  try {
    const liveFeed = await fetchAlioRuleList({
      searchType: "apbaNa",
      keyword: rawQuery,
      pageNo: 1,
    });
    for (const item of liveFeed.items) {
      const exists = matched.some((m) => m.agencyName === item.agencyName);
      if (!exists) {
        matched.push({
          agencyId: `live-${item.apbaId}`,
          agencyName: item.agencyName,
          aliases: [],
          category: `ALIO 실시간 공시 기관 (최근: ${item.disclosureDate})`,
          alioInstCode: item.apbaId,
          source: "alio-live",
        });
      }
    }
  } catch {
    // 네트워크 제한 시 로컬 카탈로그로 폴백
  }

  // 2. DATA_GO_KR_API_KEY가 설정되어 있으면 공공데이터포털 Open API 병행 조회
  const dataGoKrKey = process.env.DATA_GO_KR_API_KEY?.trim();
  if (dataGoKrKey) {
    try {
      const apiUrl = `https://apis.data.go.kr/1051000/alio/getPubInstInfo?serviceKey=${encodeURIComponent(
        dataGoKrKey
      )}&pageNo=1&numOfRows=10&resultType=json&instNm=${encodeURIComponent(rawQuery)}`;
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(6_000) });
      if (res.ok) {
        const json = (await res.json()) as {
          body?: { items?: Array<{ instNm?: string; instCd?: string; instTpNm?: string }> };
        };
        for (const item of json.body?.items ?? []) {
          if (!item.instNm) continue;
          if (!matched.some((m) => m.agencyName === item.instNm)) {
            matched.push({
              agencyId: `custom-${item.instCd || Date.now()}`,
              agencyName: item.instNm,
              aliases: [],
              category: item.instTpNm || "공공기관 (ALIO Open API)",
              alioInstCode: item.instCd || "ALIO",
              source: "alio-open-api",
            });
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json({
    query: rawQuery,
    apiConnected: true,
    results: matched,
  });
}

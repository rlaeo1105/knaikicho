import path from "node:path";
import JSZip from "jszip";
import {
  extractTextFromBuffer,
  parseArticlesFromText,
  type ParsedArticle,
} from "@/lib/regulationParser";

const ALIO_BASE = "https://www.alio.go.kr";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) SagyuHelper/1.0";

export interface AlioLiveRuleItem {
  seq: string;
  apbaId: string;
  agencyName: string;
  title: string;
  categoryDivis: string;
  disclosureDate: string; // idate (예: 2026.12.09)
  effectiveDate: string; // ruleStDa (예: 2026.11.30)
  submissionNo: string;
}

export interface AlioRuleAttachment {
  fileNo: string;
  fileName: string;
}

export interface AlioRuleDetail {
  seq: string;
  instNo: string;
  agencyName: string;
  title: string;
  categoryDivis: string;
  disclosureDate: string;
  effectiveDate: string;
  attachments: AlioRuleAttachment[];
}

interface RawAlioRuleRow {
  seq?: string | number;
  apbaId?: string;
  pname?: string;
  title?: string;
  insdRuleDivis?: string;
  idate?: string;
  ruleStDa?: string;
  submissionNo?: string;
}

/**
 * https://www.alio.go.kr/occasional/findRuleList.json 실시간 내부규정 목록 조회
 */
export async function fetchAlioRuleList(params: {
  searchType?: "apbaNa" | "title";
  keyword?: string;
  pageNo?: number;
  divis?: string;
}): Promise<{ totalCnt: number; todayCnt: number; items: AlioLiveRuleItem[] }> {
  const type = params.searchType || "apbaNa";
  const word = (params.keyword || "").trim();
  const pageNo = params.pageNo || 1;
  const divis = params.divis || "";

  const url = `${ALIO_BASE}/occasional/findRuleList.json?pageNo=${pageNo}&type=${encodeURIComponent(
    type
  )}&word=${encodeURIComponent(word)}&divis=${encodeURIComponent(divis)}`;

  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`알리오 사규 목록 조회 실패 (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    status?: string;
    data?: {
      todayCnt?: number;
      totalCnt?: number;
      result?: RawAlioRuleRow[];
    };
  };

  const rows = json.data?.result ?? [];
  const items: AlioLiveRuleItem[] = rows
    .filter((r) => Boolean(r.seq && r.title))
    .map((r) => ({
      seq: String(r.seq),
      apbaId: String(r.apbaId || "ALIO"),
      agencyName: String(r.pname || "공공기관").trim(),
      title: String(r.title || "").trim(),
      categoryDivis: String(r.insdRuleDivis || "내부규정").trim(),
      disclosureDate: String(r.idate || "").trim(),
      effectiveDate: String(r.ruleStDa || r.idate || "").trim(),
      submissionNo: String(r.submissionNo || ""),
    }));

  return {
    totalCnt: Number(json.data?.totalCnt || items.length),
    todayCnt: Number(json.data?.todayCnt || 0),
    items,
  };
}

/**
 * https://www.alio.go.kr/occasional/findRuleDtl.json?seq=... 상세 및 첨부파일 목록 조회
 */
export async function fetchAlioRuleDetail(seq: string): Promise<AlioRuleDetail> {
  const cleanSeq = String(seq).replace(/[^0-9]/g, "");
  if (!cleanSeq) {
    throw new Error("유효하지 않은 알리오 규정 번호(seq)입니다.");
  }

  const url = `${ALIO_BASE}/occasional/findRuleDtl.json?seq=${cleanSeq}`;
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`알리오 규정 상세 조회 실패 (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    data?: {
      instNo?: string;
      ruleNo?: string | number;
      title?: string;
      retryRvsnYmd?: string;
      insdRuleDivis?: string;
      idate?: string;
      pname?: string;
      bFiles?: string;
    };
  };

  const d = json.data;
  if (!d) {
    throw new Error(`알리오 규정 상세 데이터가 비어 있습니다 (seq=${cleanSeq})`);
  }

  const attachments: AlioRuleAttachment[] = [];
  if (d.bFiles) {
    for (const part of d.bFiles.split(",")) {
      const [fileNo, fileName] = part.split("|");
      if (fileNo && fileName) {
        attachments.push({
          fileNo: fileNo.trim(),
          fileName: fileName.trim(),
        });
      }
    }
  }

  // fileNo 오름차순 정렬 → 마지막 항목이 가장 최신 개정 첨부파일
  attachments.sort((a, b) => Number(a.fileNo) - Number(b.fileNo));

  return {
    seq: cleanSeq,
    instNo: String(d.instNo || "ALIO"),
    agencyName: String(d.pname || "공공기관").trim(),
    title: String(d.title || "내부규정").trim(),
    categoryDivis: String(d.insdRuleDivis || "내부규정").trim(),
    disclosureDate: String(d.idate || "").trim(),
    effectiveDate: String(d.retryRvsnYmd || d.idate || "").trim(),
    attachments,
  };
}

const DIRECT_EXTS = [".hwpx", ".pdf", ".docx", ".txt", ".md", ".json"];

function extractFallbackHwpText(buf: Buffer): string {
  // HWP v5 OLE 컨테이너 내부의 PrvText(미리보기 UTF-16LE 텍스트) 구간 추출 시도
  const utf16 = buf.toString("utf16le");
  const matches =
    utf16.match(/[가-힣A-Za-z0-9][가-힣A-Za-z0-9\s().,·\-:①②③④⑤⑥⑦⑧⑨⑩<>「」『』\[\]]{8,}/g) || [];
  const filtered = matches
    .map((m) => m.trim())
    .filter((m) => /[가-힣]{2,}/.test(m));
  return filtered.join("\n").slice(0, 20_000).trim();
}

async function extractFromZipBuffer(buf: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buf);
  const entries = Object.keys(zip.files)
    .filter((name) => !zip.files[name].dir)
    .sort();

  // 최신 파일 우선 탐색을 위해 역순 정렬 후 지원 확장자 추출
  for (const entryName of entries.reverse()) {
    const ext = path.extname(entryName).toLowerCase();
    if (DIRECT_EXTS.includes(ext)) {
      const innerBuf = Buffer.from(await zip.files[entryName].async("nodebuffer"));
      const text = await extractTextFromBuffer(innerBuf, entryName);
      if (text && text.length >= 20) return text;
    }
  }
  return "";
}

/**
 * 알리오 규정 첨부파일 중 가장 최신 파일을 다운로드하여 조문 단위로 파싱합니다.
 */
export async function downloadAndParseLatestAlioRule(detail: AlioRuleDetail): Promise<{
  latestFileNo: string;
  latestFileName: string;
  detailUrl: string;
  downloadUrl: string;
  rawText: string;
  articles: ParsedArticle[];
}> {
  const detailUrl = `${ALIO_BASE}/occasional/ruleDtl.do?seq=${detail.seq}`;
  const reversed = [...detail.attachments].reverse();

  // 1순위: 최신 직접 파싱 가능 포맷(.hwpx, .pdf, .docx 등), 2순위: .zip, 3순위: .hwp
  const chosen =
    reversed.find((f) => DIRECT_EXTS.includes(path.extname(f.fileName).toLowerCase())) ||
    reversed.find((f) => path.extname(f.fileName).toLowerCase() === ".zip") ||
    reversed[0];

  const recordPrefix = `alio-rule-${detail.seq}`;

  if (!chosen) {
    const metaOnly = `제1조(알리오 공시 사규 정보) ${detail.agencyName}의 「${detail.title}」 (분류: ${detail.categoryDivis}, 공시일: ${detail.disclosureDate}, 시행·개정일: ${detail.effectiveDate}) 공시 항목입니다.`;
    return {
      latestFileNo: "none",
      latestFileName: "첨부파일 없음",
      detailUrl,
      downloadUrl: detailUrl,
      rawText: metaOnly,
      articles: parseArticlesFromText(metaOnly, recordPrefix),
    };
  }

  const downloadUrl = `${ALIO_BASE}/download/rulefiledown.json?fileNo=${encodeURIComponent(
    chosen.fileNo
  )}`;

  let extracted = "";
  try {
    const fileRes = await fetch(downloadUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Referer: detailUrl,
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (fileRes.ok) {
      const buf = Buffer.from(await fileRes.arrayBuffer());
      const ext = path.extname(chosen.fileName).toLowerCase();

      if (DIRECT_EXTS.includes(ext)) {
        extracted = await extractTextFromBuffer(buf, chosen.fileName);
      } else if (ext === ".zip") {
        extracted = await extractFromZipBuffer(buf);
      } else if (ext === ".hwp") {
        extracted = extractFallbackHwpText(buf);
      }
    }
  } catch {
    // 다운로드/파싱 오류 시 메타데이터 요약으로 안전 폴백
  }

  if (!extracted || extracted.trim().length < 15) {
    extracted = `제1조(공시 개요) ${detail.agencyName} 「${detail.title}」 (분류: ${detail.categoryDivis}, 최근 개정·시행일: ${detail.effectiveDate}, 알리오 공시일: ${detail.disclosureDate})\n첨부원문: ${chosen.fileName} (${downloadUrl})`;
  }

  const cleanText = extracted.slice(0, 30_000);
  const articles = parseArticlesFromText(cleanText, recordPrefix);

  return {
    latestFileNo: chosen.fileNo,
    latestFileName: chosen.fileName,
    detailUrl,
    downloadUrl,
    rawText: cleanText,
    articles,
  };
}

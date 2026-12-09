import fs from "node:fs";
import path from "node:path";
import type { RegulationsDataset } from "@/lib/types";
import { readUploadedRegulations } from "@/lib/uploadedStore";

export interface RawRegulationFile {
  fileName: string;
  content: string;
}

const MAX_RAW_FILE_CHARS = 20_000;
const SUPPORTED_EXTENSIONS = new Set([".txt", ".md", ".json", ".csv"]);

/**
 * 서버 사이드 전용: /data/regulations.json 과 /data/raw_regulations 폴더의 모든 텍스트/마크다운/JSON 사규 파일을 읽어
 * Gemini RAG 컨텍스트 문자열로 구성합니다.
 */
export function loadRegulationsDatasetServer(): RegulationsDataset {
  const jsonPath = path.join(process.cwd(), "data", "regulations.json");
  const raw = fs.readFileSync(jsonPath, "utf-8");
  return JSON.parse(raw) as RegulationsDataset;
}

export function loadRawRegulationFiles(): RawRegulationFile[] {
  const rawDir = path.join(process.cwd(), "data", "raw_regulations");
  if (!fs.existsSync(rawDir)) {
    return [];
  }

  const entries = fs.readdirSync(rawDir, { withFileTypes: true });
  const files: RawRegulationFile[] = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) continue;

    try {
      const fullPath = path.join(rawDir, entry.name);
      const text = fs.readFileSync(fullPath, "utf-8").trim();
      if (text.length > 0) {
        files.push({
          fileName: entry.name,
          content: text.slice(0, MAX_RAW_FILE_CHARS),
        });
      }
    } catch {
      // Skip unreadable file without crashing the entire search
    }
  }

  return files;
}

export function buildRagContext(): {
  dataset: RegulationsDataset;
  contextText: string;
  rawFileCount: number;
} {
  const dataset = loadRegulationsDatasetServer();
  const rawFiles = loadRawRegulationFiles();

  const sections: string[] = [];

  // 1. 우리 회사 현행 사규 (/data/regulations.json)
  sections.push("=== [1] 우리 회사 현행 사규 데이터 (/data/regulations.json) ===");
  for (const reg of dataset.regulations) {
    sections.push(
      `\n[규정ID: ${reg.id}] 기관명: 우리 회사 | 규정명: ${reg.name} | 분야: ${reg.category} | 소관부서: ${reg.department} | 최종개정일: ${reg.lastRevisedDate}\n요약: ${reg.summary}`
    );
    for (const art of reg.articles) {
      sections.push(
        `  - [조문ID: ${art.id}] ${art.number}(${art.title})\n${art.content
          .split("\n")
          .map((line) => `    ${line}`)
          .join("\n")}`
      );
      if (art.crossReferences && art.crossReferences.length > 0) {
        const refs = art.crossReferences
          .map(
            (r) =>
              `${r.targetRegName} ${r.targetArticleNumber}(${r.targetArticleTitle}): ${r.relationNote}`
          )
          .join("; ");
        sections.push(`    (연계 조문: ${refs})`);
      }
    }
  }

  // 2. 내장 타기관 비교 기준 데이터
  if (dataset.comparisons.length > 0) {
    sections.push("\n=== [2] 등록된 타기관 비교 기준 데이터 ===");
    for (const comp of dataset.comparisons) {
      sections.push(`\n[${comp.title}] (${comp.subtitle})`);
      for (const row of comp.rows) {
        sections.push(
          `  - 항목: ${row.item} | 우리 회사: ${row.ourCompany} | 모회사(공사): ${row.parentCompany} | 공무원: ${row.civilServant} | 근거: ${row.basis} (regId=${row.regId}, articleId=${row.articleId})`
        );
      }
    }
  }

  // 3. 추가 원문 파일 (/data/raw_regulations/*)
  if (rawFiles.length > 0) {
    sections.push("\n=== [3] 추가 사규 원문 파일 (/data/raw_regulations) ===");
    for (const file of rawFiles) {
      sections.push(`\n--- 파일명: ${file.fileName} ---\n${file.content}`);
    }
  }

  // 4. 관리자 업로드 사규 및 알리오(ALIO) 공시 연동 사규 (/data/uploaded_regulations.json)
  const uploadedRecords = readUploadedRegulations();
  if (uploadedRecords.length > 0) {
    sections.push("\n=== [4] 관리자 업로드 및 알리오(ALIO) 공시 연동 사규 ===");
    for (const rec of uploadedRecords) {
      const tag = rec.sourceType === "alio" ? "알리오 공시" : "관리자 업로드";
      const role = rec.scope === "official" ? "공식 사규" : "타기관 비교 기준";
      sections.push(
        `\n[${tag} · ${role}] 기관명: ${rec.organization} | 규정명: ${rec.name} | 부서/분류: ${rec.department}`
      );
      for (const art of rec.articles.slice(0, 25)) {
        sections.push(`  - ${art.number}(${art.title}): ${art.content}`);
      }
    }
  }

  return {
    dataset,
    contextText: sections.join("\n"),
    rawFileCount: rawFiles.length + uploadedRecords.length,
  };
}

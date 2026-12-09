import fs from "node:fs";
import path from "node:path";
import type { ParsedArticle } from "@/lib/regulationParser";

export interface UploadedRegulationRecord {
  id: string;
  name: string;
  organization: string;
  scope: "official" | "benchmark";
  sourceType: "upload" | "alio";
  department: string;
  fileName?: string;
  alioUrl?: string;
  uploadedAt: string;
  rawText: string;
  articles: ParsedArticle[];
}

const STORE_PATH = path.join(process.cwd(), "data", "uploaded_regulations.json");

export function readUploadedRegulations(): UploadedRegulationRecord[] {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UploadedRegulationRecord[]) : [];
  } catch {
    return [];
  }
}

export function writeUploadedRegulations(records: UploadedRegulationRecord[]): void {
  const dir = path.dirname(STORE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(records, null, 2), "utf-8");
}

export function upsertUploadedRegulation(
  record: UploadedRegulationRecord
): UploadedRegulationRecord[] {
  const list = readUploadedRegulations();
  const idx = list.findIndex((item) => item.id === record.id);
  if (idx >= 0) {
    list[idx] = record;
  } else {
    list.unshift(record);
  }
  writeUploadedRegulations(list);
  return list;
}

export function deleteUploadedRegulation(id: string): UploadedRegulationRecord[] {
  const list = readUploadedRegulations().filter((item) => item.id !== id);
  writeUploadedRegulations(list);
  return list;
}

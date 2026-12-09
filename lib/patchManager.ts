import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface PatchFileInput {
  targetPath: string; // e.g., "components/draft/Sample.tsx"
  content: string;
}

export interface PatchFileRecord {
  targetPath: string;
  isNew: boolean;
  lines: number;
  bytes: number;
}

export interface PatchHistoryEntry {
  version: string;
  timestamp: string;
  author: string;
  summary: string;
  action: "deploy" | "rollback";
  rolledBackFrom?: string;
  backupDir: string;
  checks: {
    securityPassed: boolean;
    tscPassed: boolean;
  };
  files: PatchFileRecord[];
}

const HISTORY_PATH = path.join(process.cwd(), "data", "patch_history.json");
const BACKUPS_ROOT = path.join(process.cwd(), ".backups");

const ALLOWED_ROOTS = ["app/", "components/", "lib/", "data/"];
const ALLOWED_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".json", ".css"]);
const BLOCKED_PATHS = new Set([
  "data/patch_history.json",
  "data/uploaded_regulations.json",
]);

export const SHARED_CORE_FILES = new Set([
  "app/page.tsx",
  "app/layout.tsx",
  "app/globals.css",
  "lib/types.ts",
  "lib/moduleCatalog.ts",
  "components/main/TopNavbar.tsx",
  "data/regulations.json",
  "data/glossary.json",
]);

export function isSharedCoreFile(normalizedPath: string): boolean {
  return SHARED_CORE_FILES.has(normalizedPath);
}

export function readPatchHistory(): PatchHistoryEntry[] {
  try {
    if (!fs.existsSync(HISTORY_PATH)) return [];
    const raw = fs.readFileSync(HISTORY_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PatchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function writePatchHistory(entries: PatchHistoryEntry[]): void {
  const dir = path.dirname(HISTORY_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(entries, null, 2), "utf-8");
}

export function getNextPatchVersion(history: PatchHistoryEntry[]): string {
  let maxPatch = 0;
  for (const h of history) {
    const m = h.version.match(/^v1\.0\.(\d+)$/);
    if (m) {
      maxPatch = Math.max(maxPatch, Number(m[1]));
    }
  }
  return `v1.0.${maxPatch + 1}`;
}

export function normalizeSafeRelativePath(rawPath: string): {
  ok: boolean;
  normalized: string;
  error?: string;
} {
  const cleaned = rawPath.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..") || path.isAbsolute(cleaned)) {
    return {
      ok: false,
      normalized: cleaned,
      error: `허용되지 않는 경로 형식입니다: ${rawPath}`,
    };
  }
  if (BLOCKED_PATHS.has(cleaned)) {
    return {
      ok: false,
      normalized: cleaned,
      error: `시스템 보호 파일은 패치로 덮어쓸 수 없습니다: ${cleaned}`,
    };
  }
  const hasAllowedRoot = ALLOWED_ROOTS.some((r) => cleaned.startsWith(r));
  if (!hasAllowedRoot) {
    return {
      ok: false,
      normalized: cleaned,
      error: `허용된 폴더(app/, components/, lib/, data/) 외부 경로입니다: ${cleaned}`,
    };
  }
  const ext = path.extname(cleaned).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    return {
      ok: false,
      normalized: cleaned,
      error: `허용되지 않는 확장자입니다(${ext}). .ts, .tsx, .js, .jsx, .json, .css만 가능합니다.`,
    };
  }
  return { ok: true, normalized: cleaned };
}

export function validateCodeSecurity(
  targetPath: string,
  content: string
): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const ext = path.extname(targetPath).toLowerCase();

  if (ext === ".json") {
    try {
      JSON.parse(content);
    } catch {
      issues.push(`${targetPath}: 유효한 JSON 형식이 아닙니다.`);
    }
    return { ok: issues.length === 0, issues };
  }

  if (/\b(eval|Function)\s*\(|dangerouslySetInnerHTML|document\.write\s*\(/.test(content)) {
    issues.push(`${targetPath}: 보안상 금지된 동적 코드 실행/XSS 패턴(eval, Function, dangerouslySetInnerHTML)이 포함되어 있습니다.`);
  }

  if (/<script[^>]+src=["']https?:\/\//i.test(content)) {
    issues.push(`${targetPath}: 외부 CDN <script> 동적 로드는 공공기관 보안 지침상 허용되지 않습니다.`);
  }

  const isClient =
    targetPath.startsWith("components/") ||
    content.includes('"use client"') ||
    content.includes("'use client'");
  if (
    isClient &&
    (content.includes("GEMINI_API_KEY") ||
      content.includes("DATA_GO_KR_API_KEY") ||
      content.includes("NEXT_PUBLIC_GEMINI"))
  ) {
    issues.push(`${targetPath}: 클라이언트 코드에 서버 API 키 변수가 노출되어 있습니다.`);
  }

  return { ok: issues.length === 0, issues };
}

export async function runTypeScriptCheck(): Promise<{
  ok: boolean;
  output: string;
}> {
  const rootDir = process.cwd();
  const tscBin = path.join(rootDir, "node_modules", "typescript", "bin", "tsc");
  try {
    await execFileAsync(process.execPath, [tscBin, "--noEmit"], {
      cwd: rootDir,
      timeout: 30_000,
    });
    return { ok: true, output: "TypeScript 컴파일 검증 통과 (오류 0건)" };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    const detail = (e.stdout || e.stderr || e.message || "TypeScript 검증 오류").trim();
    return { ok: false, output: detail.slice(0, 1500) };
  }
}

export function saveBackupSnapshot(
  version: string,
  files: PatchFileInput[]
): { backupDirRel: string; records: PatchFileRecord[] } {
  const rootDir = process.cwd();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const backupDirName = `${version}_${stamp}`;
  const backupDirAbs = path.join(BACKUPS_ROOT, backupDirName);
  fs.mkdirSync(backupDirAbs, { recursive: true });

  const records: PatchFileRecord[] = [];

  for (const f of files) {
    const liveAbs = path.join(rootDir, f.targetPath);
    const exists = fs.existsSync(liveAbs);

    if (exists) {
      const backupFileAbs = path.join(backupDirAbs, f.targetPath);
      fs.mkdirSync(path.dirname(backupFileAbs), { recursive: true });
      fs.copyFileSync(liveAbs, backupFileAbs);
    }

    records.push({
      targetPath: f.targetPath,
      isNew: !exists,
      lines: f.content.split(/\r?\n/).length,
      bytes: Buffer.byteLength(f.content, "utf-8"),
    });
  }

  return {
    backupDirRel: `.backups/${backupDirName}`,
    records,
  };
}

export function restoreFromBackup(
  backupDirRel: string,
  records: PatchFileRecord[]
): void {
  const rootDir = process.cwd();
  const backupAbs = path.join(rootDir, backupDirRel);

  for (const rec of records) {
    const liveAbs = path.join(rootDir, rec.targetPath);
    if (rec.isNew) {
      if (fs.existsSync(liveAbs)) {
        fs.unlinkSync(liveAbs);
      }
    } else {
      const snapAbs = path.join(backupAbs, rec.targetPath);
      if (fs.existsSync(snapAbs)) {
        fs.mkdirSync(path.dirname(liveAbs), { recursive: true });
        fs.copyFileSync(snapAbs, liveAbs);
      }
    }
  }
}

import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export interface FileCodeStat {
  file: string;
  category: "페이지/레이아웃" | "API 라우트" | "UI 컴포넌트" | "코어 로직/유틸" | "기타";
  lines: number;
  codeLines: number;
  bytes: number;
  status: "good" | "warn" | "split";
}

const TARGET_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx"]);
const SCAN_ROOTS = ["app", "components", "lib"];

function categorizeFile(relPath: string): FileCodeStat["category"] {
  const norm = relPath.replace(/\\/g, "/");
  if (norm.startsWith("app/api/")) return "API 라우트";
  if (norm.startsWith("app/")) return "페이지/레이아웃";
  if (norm.startsWith("components/")) return "UI 컴포넌트";
  if (norm.startsWith("lib/")) return "코어 로직/유틸";
  return "기타";
}

function walkDir(dir: string, rootDir: string, out: FileCodeStat[]) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full, rootDir, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!TARGET_EXTENSIONS.has(ext)) continue;
      const content = fs.readFileSync(full, "utf-8");
      const allLines = content.split(/\r?\n/);
      const lines = allLines.length;
      const codeLines = allLines.filter((l) => l.trim().length > 0).length;
      const bytes = Buffer.byteLength(content, "utf-8");
      const rel = path.relative(rootDir, full).replace(/\\/g, "/");

      const status: FileCodeStat["status"] =
        lines > 350 ? "split" : lines > 250 ? "warn" : "good";

      out.push({
        file: rel,
        category: categorizeFile(rel),
        lines,
        codeLines,
        bytes,
        status,
      });
    }
  }
}

export async function GET() {
  const rootDir = process.cwd();
  const files: FileCodeStat[] = [];

  for (const sub of SCAN_ROOTS) {
    walkDir(path.join(rootDir, sub), rootDir, files);
  }

  files.sort((a, b) => b.lines - a.lines);

  const totalFiles = files.length;
  const totalLines = files.reduce((acc, f) => acc + f.lines, 0);
  const totalCodeLines = files.reduce((acc, f) => acc + f.codeLines, 0);
  const splitRecommendedCount = files.filter((f) => f.status === "split").length;

  return NextResponse.json({
    summary: {
      totalFiles,
      totalLines,
      totalCodeLines,
      avgLines: totalFiles > 0 ? Math.round(totalLines / totalFiles) : 0,
      splitRecommendedCount,
    },
    files,
  });
}

import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { NextResponse } from "next/server";
import {
  isSharedCoreFile,
  normalizeSafeRelativePath,
  readPatchHistory,
  validateCodeSecurity,
} from "@/lib/patchManager";
import { getKoreanFeatureLabel } from "@/lib/moduleCatalog";

export const runtime = "nodejs";

export interface PreviewFileItem {
  targetPath: string;
  featureLabel: string;
  status: "new" | "overwrite";
  lines: number;
  bytes: number;
  isSharedCore: boolean;
  recentTouch?: {
    version: string;
    author: string;
    timestamp: string;
  };
  valid: boolean;
  issues: string[];
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const targetPathsRaw = String(formData.get("targetPaths") || "[]");
    const uploadedFiles = formData.getAll("files") as File[];

    if (!uploadedFiles || uploadedFiles.length === 0) {
      return NextResponse.json({ files: [], warnings: [] });
    }

    let providedPaths: string[] = [];
    try {
      const parsed = JSON.parse(targetPathsRaw);
      if (Array.isArray(parsed)) providedPaths = parsed.map(String);
    } catch {
      providedPaths = [];
    }

    const rawEntries: { targetPath: string; content: string }[] = [];

    for (let i = 0; i < uploadedFiles.length; i++) {
      const file = uploadedFiles[i];
      const buf = Buffer.from(await file.arrayBuffer());

      if (file.name.toLowerCase().endsWith(".zip")) {
        const zip = await JSZip.loadAsync(buf);
        const entries = Object.values(zip.files).filter((entry) => !entry.dir);
        for (const entry of entries) {
          const text = await entry.async("string");
          rawEntries.push({
            targetPath: entry.name,
            content: text,
          });
        }
      } else {
        const targetPath = providedPaths[i]?.trim() || file.name;
        rawEntries.push({
          targetPath,
          content: buf.toString("utf-8"),
        });
      }
    }

    const history = readPatchHistory().filter((h) => h.action === "deploy");
    const recentByPath = new Map<
      string,
      { version: string; author: string; timestamp: string }
    >();
    for (const h of history) {
      for (const f of h.files) {
        if (!recentByPath.has(f.targetPath)) {
          recentByPath.set(f.targetPath, {
            version: h.version,
            author: h.author,
            timestamp: h.timestamp,
          });
        }
      }
    }

    const rootDir = process.cwd();
    const previewFiles: PreviewFileItem[] = [];
    const warnings: string[] = [];

    for (const item of rawEntries) {
      const pathCheck = normalizeSafeRelativePath(item.targetPath);
      const normPath = pathCheck.normalized || item.targetPath;
      const issues: string[] = [];

      if (!pathCheck.ok) {
        issues.push(pathCheck.error || "허용되지 않는 경로입니다.");
      } else {
        const secCheck = validateCodeSecurity(normPath, item.content);
        if (!secCheck.ok) {
          issues.push(...secCheck.issues);
        }
      }

      const liveAbs = path.join(rootDir, normPath);
      const exists = pathCheck.ok && fs.existsSync(liveAbs);
      const isShared = pathCheck.ok && isSharedCoreFile(normPath);
      const recentTouch = pathCheck.ok ? recentByPath.get(normPath) : undefined;

      previewFiles.push({
        targetPath: normPath,
        featureLabel: getKoreanFeatureLabel(normPath),
        status: exists ? "overwrite" : "new",
        lines: item.content.split(/\r?\n/).length,
        bytes: Buffer.byteLength(item.content, "utf-8"),
        isSharedCore: isShared,
        recentTouch,
        valid: issues.length === 0,
        issues,
      });
    }

    const sharedFiles = previewFiles.filter((f) => f.isSharedCore);
    if (sharedFiles.length > 0) {
      warnings.push(
        `공통 핵심 파일 ${sharedFiles.length}개(${sharedFiles
          .map((f) => f.targetPath)
          .join(", ")})가 포함되어 있습니다. 메인 작업분이나 다른 팀원 수정분을 덮어쓰지 않는지 확인하세요.`
      );
    }

    const recentOverlap = previewFiles.filter((f) => f.recentTouch);
    if (recentOverlap.length > 0) {
      warnings.push(
        `최근 패치로 반영된 이력이 있는 파일 ${recentOverlap.length}개가 포함되어 있습니다. (이전 작업자와 변경 내용이 겹칠 수 있음)`
      );
    }

    const invalidCount = previewFiles.filter((f) => !f.valid).length;
    if (invalidCount > 0) {
      warnings.push(
        `경로 또는 보안 사전 검사에서 차단될 파일이 ${invalidCount}개 있습니다.`
      );
    }

    return NextResponse.json({
      files: previewFiles,
      warnings,
      summary: {
        total: previewFiles.length,
        newCount: previewFiles.filter((f) => f.status === "new").length,
        overwriteCount: previewFiles.filter((f) => f.status === "overwrite").length,
        sharedCount: sharedFiles.length,
        invalidCount,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "패치 미리보기 분석 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

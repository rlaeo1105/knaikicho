import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { NextResponse } from "next/server";
import {
  getNextPatchVersion,
  normalizeSafeRelativePath,
  readPatchHistory,
  restoreFromBackup,
  runTypeScriptCheck,
  saveBackupSnapshot,
  validateCodeSecurity,
  writePatchHistory,
  type PatchFileInput,
  type PatchHistoryEntry,
} from "@/lib/patchManager";

export const runtime = "nodejs";

export async function GET() {
  const history = readPatchHistory();
  return NextResponse.json({
    currentVersion: history[0]?.version ?? "v1.0.0",
    nextVersion: getNextPatchVersion(history),
    history,
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const author = String(formData.get("author") || "").trim() || "담당자";
    const summary = String(formData.get("summary") || "").trim() || "모듈 패치 반영";
    const targetPathsRaw = String(formData.get("targetPaths") || "[]");
    const uploadedFiles = formData.getAll("files") as File[];

    if (!uploadedFiles || uploadedFiles.length === 0) {
      return NextResponse.json(
        { error: "반영할 패치 파일(.ts, .tsx, .js, .json, .css 또는 .zip)을 선택해 주세요." },
        { status: 400 }
      );
    }

    let providedPaths: string[] = [];
    try {
      const parsed = JSON.parse(targetPathsRaw);
      if (Array.isArray(parsed)) providedPaths = parsed.map(String);
    } catch {
      providedPaths = [];
    }

    const stagedInputs: PatchFileInput[] = [];

    for (let i = 0; i < uploadedFiles.length; i++) {
      const file = uploadedFiles[i];
      const buf = Buffer.from(await file.arrayBuffer());

      if (file.name.toLowerCase().endsWith(".zip")) {
        const zip = await JSZip.loadAsync(buf);
        const entries = Object.values(zip.files).filter((entry) => !entry.dir);
        for (const entry of entries) {
          const text = await entry.async("string");
          stagedInputs.push({
            targetPath: entry.name,
            content: text,
          });
        }
      } else {
        const targetPath = providedPaths[i]?.trim() || file.name;
        stagedInputs.push({
          targetPath,
          content: buf.toString("utf-8"),
        });
      }
    }

    if (stagedInputs.length === 0) {
      return NextResponse.json(
        { error: "압축 파일 내부에 반영할 소스 파일이 없습니다." },
        { status: 400 }
      );
    }

    // 1. 경로 화이트리스트 및 보안 패턴 사전 검사
    const normalizedInputs: PatchFileInput[] = [];
    const validationErrors: string[] = [];

    for (const item of stagedInputs) {
      const pathCheck = normalizeSafeRelativePath(item.targetPath);
      if (!pathCheck.ok) {
        validationErrors.push(pathCheck.error || "경로 오류");
        continue;
      }
      const secCheck = validateCodeSecurity(pathCheck.normalized, item.content);
      if (!secCheck.ok) {
        validationErrors.push(...secCheck.issues);
        continue;
      }
      normalizedInputs.push({
        targetPath: pathCheck.normalized,
        content: item.content,
      });
    }

    if (validationErrors.length > 0) {
      return NextResponse.json(
        {
          error: "보안 및 경로 검증을 통과하지 못해 반영이 차단되었습니다.",
          details: validationErrors,
        },
        { status: 400 }
      );
    }

    // 2. 백업 스냅샷 생성 후 실 폴더 복사
    const history = readPatchHistory();
    const nextVersion = getNextPatchVersion(history);
    const { backupDirRel, records } = saveBackupSnapshot(nextVersion, normalizedInputs);

    const rootDir = process.cwd();
    for (const item of normalizedInputs) {
      const destAbs = path.join(rootDir, item.targetPath);
      fs.mkdirSync(path.dirname(destAbs), { recursive: true });
      fs.writeFileSync(destAbs, item.content, "utf-8");
    }

    // 3. TypeScript 전체 컴파일 검증 (오류 시 즉시 자동 롤백)
    const tscResult = await runTypeScriptCheck();
    if (!tscResult.ok) {
      restoreFromBackup(backupDirRel, records);
      const backupAbs = path.join(rootDir, backupDirRel);
      if (fs.existsSync(backupAbs)) {
        fs.rmSync(backupAbs, { recursive: true, force: true });
      }
      return NextResponse.json(
        {
          error: "TypeScript 컴파일 검증에 실패하여 기존 파일로 자동 원복되었습니다.",
          details: [tscResult.output],
        },
        { status: 422 }
      );
    }

    // 4. 버전 히스토리 영구 기록
    const entry: PatchHistoryEntry = {
      version: nextVersion,
      timestamp: new Date().toISOString(),
      author,
      summary,
      action: "deploy",
      backupDir: backupDirRel,
      checks: {
        securityPassed: true,
        tscPassed: true,
      },
      files: records,
    };

    const updatedHistory = [entry, ...history];
    writePatchHistory(updatedHistory);

    return NextResponse.json({
      success: true,
      entry,
      message: `${nextVersion} 반영 완료 (${records.length}개 파일 · 보안 및 타입 검증 통과)`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "패치 반영 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

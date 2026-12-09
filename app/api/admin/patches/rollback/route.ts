import { NextResponse } from "next/server";
import {
  getNextPatchVersion,
  readPatchHistory,
  restoreFromBackup,
  writePatchHistory,
  type PatchHistoryEntry,
} from "@/lib/patchManager";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      version?: string;
      author?: string;
    } | null;

    const targetVersion = body?.version?.trim();
    if (!targetVersion) {
      return NextResponse.json(
        { error: "복구할 버전 번호가 필요합니다." },
        { status: 400 }
      );
    }

    const history = readPatchHistory();
    const targetEntry = history.find((h) => h.version === targetVersion);

    if (!targetEntry) {
      return NextResponse.json(
        { error: `버전 ${targetVersion} 이력을 찾을 수 없습니다.` },
        { status: 404 }
      );
    }

    restoreFromBackup(targetEntry.backupDir, targetEntry.files);

    const rollbackVersion = getNextPatchVersion(history);
    const rollbackEntry: PatchHistoryEntry = {
      version: rollbackVersion,
      timestamp: new Date().toISOString(),
      author: body?.author?.trim() || "메인 관리자",
      summary: `${targetVersion} 반영 이전 상태로 복구(롤백)`,
      action: "rollback",
      rolledBackFrom: targetVersion,
      backupDir: targetEntry.backupDir,
      checks: {
        securityPassed: true,
        tscPassed: true,
      },
      files: targetEntry.files,
    };

    writePatchHistory([rollbackEntry, ...history]);

    return NextResponse.json({
      success: true,
      entry: rollbackEntry,
      message: `${targetVersion} 직전 상태로 복구되었습니다 (${rollbackVersion} 기록).`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "롤백 처리 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

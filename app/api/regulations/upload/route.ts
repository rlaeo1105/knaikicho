import path from "node:path";
import { NextResponse } from "next/server";
import {
  extractTextFromBuffer,
  parseArticlesFromText,
} from "@/lib/regulationParser";
import {
  deleteUploadedRegulation,
  readUploadedRegulations,
  upsertUploadedRegulation,
  type UploadedRegulationRecord,
} from "@/lib/uploadedStore";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_EXTENSIONS = new Set([".pdf", ".hwpx", ".docx", ".txt", ".md", ".json"]);

export async function GET() {
  const list = readUploadedRegulations();
  return NextResponse.json({
    count: list.length,
    records: list.map((r) => ({
      id: r.id,
      name: r.name,
      organization: r.organization,
      scope: r.scope,
      sourceType: r.sourceType,
      department: r.department,
      fileName: r.fileName,
      alioUrl: r.alioUrl,
      uploadedAt: r.uploadedAt,
      articleCount: r.articles.length,
      preview: r.rawText.slice(0, 220),
    })),
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files") as File[];
    const scopeRaw = String(formData.get("scope") || "official");
    const scope: "official" | "benchmark" =
      scopeRaw === "benchmark" ? "benchmark" : "official";
    const organization =
      String(formData.get("organization") || "").trim() ||
      (scope === "official" ? "우리 회사" : "타기관");
    const department =
      String(formData.get("department") || "").trim() || "기획조정처";

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "업로드할 파일을 1개 이상 선택해 주세요." },
        { status: 400 }
      );
    }

    const saved: UploadedRegulationRecord[] = [];
    const errors: { fileName: string; reason: string }[] = [];

    for (const file of files) {
      try {
        const ext = path.extname(file.name).toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(ext)) {
          errors.push({
            fileName: file.name,
            reason: `보안 정책상 허용되지 않는 파일 형식입니다 (${ext || "확장자 없음"}).`,
          });
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          errors.push({
            fileName: file.name,
            reason: "파일 크기가 최대 허용 한도(10MB)를 초과했습니다.",
          });
          continue;
        }
        const arrayBuf = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const rawText = await extractTextFromBuffer(buffer, file.name);

        if (!rawText || rawText.trim().length === 0) {
          errors.push({
            fileName: file.name,
            reason: "텍스트를 추출할 수 없습니다 (스캔 이미지 PDF일 수 있습니다).",
          });
          continue;
        }

        const baseName = path.basename(file.name, path.extname(file.name));
        const id = `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const articles = parseArticlesFromText(rawText, id);

        const record: UploadedRegulationRecord = {
          id,
          name: baseName,
          organization,
          scope,
          sourceType: "upload",
          department,
          fileName: file.name,
          uploadedAt: new Date().toISOString().slice(0, 10),
          rawText: rawText.slice(0, 25_000),
          articles,
        };

        upsertUploadedRegulation(record);
        saved.push(record);
      } catch (err) {
        errors.push({
          fileName: file.name,
          reason: err instanceof Error ? err.message : "파일 파싱 오류",
        });
      }
    }

    return NextResponse.json({
      success: saved.length > 0,
      savedCount: saved.length,
      saved: saved.map((r) => ({
        id: r.id,
        name: r.name,
        organization: r.organization,
        scope: r.scope,
        sourceType: r.sourceType,
        department: r.department,
        fileName: r.fileName,
        uploadedAt: r.uploadedAt,
        articleCount: r.articles.length,
        preview: r.rawText.slice(0, 220),
      })),
      errors,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "파일 업로드 처리 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "삭제할 ID가 필요합니다." }, { status: 400 });
  }
  const updated = deleteUploadedRegulation(id);
  return NextResponse.json({
    success: true,
    remainingCount: updated.length,
  });
}

import path from "node:path";
import JSZip from "jszip";

export interface ParsedArticle {
  id: string;
  number: string;
  title: string;
  content: string;
}

function stripXmlTags(xml: string): string {
  return xml
    .replace(/<\/(hp:p|w:p|p|tr|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 업로드된 파일 버퍼(PDF, HWPX, DOCX, TXT, MD, JSON)에서 순수 텍스트를 추출합니다.
 */
export async function extractTextFromBuffer(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  const ext = path.extname(fileName).toLowerCase();

  if (ext === ".txt" || ext === ".md") {
    return buffer.toString("utf-8").trim();
  }

  if (ext === ".json") {
    const raw = buffer.toString("utf-8").trim();
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2);
    } catch {
      return raw;
    }
  }

  if (ext === ".pdf") {
    const { PDFParse } = await import("pdf-parse");
    const result = await new PDFParse({ data: buffer }).getText();
    return (result?.text || "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }

  if (ext === ".hwpx") {
    const zip = await JSZip.loadAsync(buffer);
    const sectionNames = Object.keys(zip.files)
      .filter((name) => /^Contents\/section\d+\.xml$/i.test(name))
      .sort();

    const chunks: string[] = [];
    for (const sec of sectionNames) {
      const xml = await zip.files[sec].async("string");
      const text = stripXmlTags(xml);
      if (text) chunks.push(text);
    }
    return chunks.join("\n\n").trim();
  }

  if (ext === ".docx") {
    const zip = await JSZip.loadAsync(buffer);
    const docXml = zip.files["word/document.xml"];
    if (!docXml) {
      throw new Error("DOCX 파일 내부에서 word/document.xml을 찾을 수 없습니다.");
    }
    const xml = await docXml.async("string");
    return stripXmlTags(xml);
  }

  throw new Error(`지원하지 않는 파일 형식입니다: ${ext} (PDF, HWPX, DOCX, TXT, MD, JSON 지원)`);
}

/**
 * 추출된 사규 원문 텍스트에서 '제1조(목적)' 형태의 조문 단위를 자동 파싱합니다.
 */
export function parseArticlesFromText(
  rawText: string,
  prefixId = "art"
): ParsedArticle[] {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const articles: ParsedArticle[] = [];
  let current: ParsedArticle | null = null;
  let seq = 1;

  for (const line of lines) {
    // 부칙 시작 시 본문 조문 파싱 종료 또는 별도 조문으로 포함
    const match = line.match(
      /^(제\s*\d+\s*조(?:의\s*\d+)?)\s*(?:\(([^)]+)\))?(.*)$/
    );
    if (match) {
      if (current) {
        articles.push(current);
      }
      const number = match[1].replace(/\s+/g, "");
      const title = (match[2] || "조문").trim();
      const rest = (match[3] || "").trim();
      current = {
        id: `${prefixId}-${seq++}`,
        number,
        title,
        content: rest || line,
      };
      continue;
    }

    if (current) {
      current.content = `${current.content}\n${line}`;
    }
  }

  if (current) {
    articles.push(current);
  }

  // 조문 패턴이 감지되지 않은 일반 규정/공시 문서는 단일 항목으로 저장
  if (articles.length === 0 && rawText.trim().length > 0) {
    articles.push({
      id: `${prefixId}-1`,
      number: "전문",
      title: "추출 본문",
      content: rawText.slice(0, 6000),
    });
  }

  return articles;
}

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from "docx";
import type { DiffToken } from "@/lib/diff";

export interface DocxExportParams {
  regulationName: string;
  articleNumber: string;
  articleTitle: string;
  originalText: string;
  revisedText: string;
  diffTokens: DiffToken[];
  reason: string;
}

const FONT_NAME = "맑은 고딕";

function createLineParagraphs(text: string, fontSizeHalfPt = 20): Paragraph[] {
  return text.split("\n").map(
    (line) =>
      new Paragraph({
        spacing: { after: 80, line: 300 },
        children: [
          new TextRun({
            text: line,
            font: FONT_NAME,
            size: fontSizeHalfPt,
            color: "1E293B",
          }),
        ],
      })
  );
}

/**
 * Diff 토큰을 줄바꿈(\n) 단위로 나누어 Word Paragraph 배열로 변환합니다.
 * - 삭제: 빨간색 취소선 (#DC2626)
 * - 추가: 파란색 밑줄 굵게 (#1D4ED8)
 */
function createDiffParagraphs(tokens: DiffToken[]): Paragraph[] {
  const lines: DiffToken[][] = [[]];

  for (const token of tokens) {
    const parts = token.value.split("\n");
    parts.forEach((part, idx) => {
      if (idx > 0) {
        lines.push([]);
      }
      if (part.length > 0) {
        lines[lines.length - 1].push({
          value: part,
          added: token.added,
          removed: token.removed,
        });
      }
    });
  }

  return lines.map(
    (lineTokens) =>
      new Paragraph({
        spacing: { after: 80, line: 300 },
        children:
          lineTokens.length === 0
            ? [new TextRun({ text: "", font: FONT_NAME, size: 20 })]
            : lineTokens.map((t) => {
                if (t.added) {
                  return new TextRun({
                    text: t.value,
                    font: FONT_NAME,
                    size: 20,
                    color: "1D4ED8",
                    bold: true,
                    underline: {
                      type: UnderlineType.SINGLE,
                      color: "1D4ED8",
                    },
                  });
                }
                if (t.removed) {
                  return new TextRun({
                    text: t.value,
                    font: FONT_NAME,
                    size: 20,
                    color: "DC2626",
                    strike: true,
                  });
                }
                return new TextRun({
                  text: t.value,
                  font: FONT_NAME,
                  size: 20,
                  color: "0F172A",
                });
              }),
      })
  );
}

/**
 * 1페이지: 신·구조문대비표 (3단 표, 취소선/밑줄 서식)
 * 2페이지: 개정 전문 + 하단 부칙 템플릿 ("부칙 <제000호, 2026. 00. 00.> 이 규정은 공포한 날부터 시행한다.")
 * 통합 Word(.docx) 파일을 생성하고 브라우저에서 즉시 다운로드합니다.
 */
export async function downloadIntegratedWordDocx(params: DocxExportParams): Promise<void> {
  const {
    regulationName,
    articleNumber,
    articleTitle,
    originalText,
    revisedText,
    diffTokens,
    reason,
  } = params;

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 6, color: "334155" },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: "334155" },
    left: { style: BorderStyle.SINGLE, size: 6, color: "334155" },
    right: { style: BorderStyle.SINGLE, size: 6, color: "334155" },
  };

  const cellMargins = {
    top: 120,
    bottom: 120,
    left: 140,
    right: 140,
  };

  const shinguTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      // Header Row
      new TableRow({
        tableHeader: true,
        children: [
          { label: "현 행", width: 36 },
          { label: "개 정 안", width: 40 },
          { label: "개정사유", width: 24 },
        ].map(
          (col) =>
            new TableCell({
              width: { size: col.width, type: WidthType.PERCENTAGE },
              borders: cellBorders,
              margins: cellMargins,
              shading: {
                type: ShadingType.CLEAR,
                fill: "F1F5F9",
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: col.label,
                      font: FONT_NAME,
                      size: 21,
                      bold: true,
                      color: "0F172A",
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      // Body Row
      new TableRow({
        children: [
          // 현행
          new TableCell({
            width: { size: 36, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            margins: cellMargins,
            children: [
              new Paragraph({
                spacing: { after: 100 },
                children: [
                  new TextRun({
                    text: `${articleNumber}(${articleTitle})`,
                    font: FONT_NAME,
                    size: 20,
                    bold: true,
                    color: "0F172A",
                  }),
                ],
              }),
              ...createLineParagraphs(originalText, 20),
            ],
          }),
          // 개정안 (Diff 반영)
          new TableCell({
            width: { size: 40, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            margins: cellMargins,
            children: [
              new Paragraph({
                spacing: { after: 100 },
                children: [
                  new TextRun({
                    text: `${articleNumber}(${articleTitle})`,
                    font: FONT_NAME,
                    size: 20,
                    bold: true,
                    color: "0F172A",
                  }),
                ],
              }),
              ...createDiffParagraphs(diffTokens),
            ],
          }),
          // 개정사유
          new TableCell({
            width: { size: 24, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            margins: cellMargins,
            children: createLineParagraphs(reason || "개정사유 미입력", 19),
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    creator: "사규통합 도우미",
    title: `${regulationName} ${articleNumber} 신구대조표 및 개정 전문`,
    description: "사규통합 도우미에서 자동 생성된 신·구조문대비표 및 개정 전문 통합 문서",
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134, // ~20mm
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        children: [
          // ===== PAGE 1: 신·구조문대비표 =====
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `「${regulationName}」 신·구조문대비표`,
                font: FONT_NAME,
                size: 30,
                bold: true,
                color: "0F172A",
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: "※ 범례: ",
                font: FONT_NAME,
                size: 18,
                color: "64748B",
              }),
              new TextRun({
                text: "삭제 문구",
                font: FONT_NAME,
                size: 18,
                color: "DC2626",
                strike: true,
              }),
              new TextRun({
                text: "  /  ",
                font: FONT_NAME,
                size: 18,
                color: "64748B",
              }),
              new TextRun({
                text: "추가 문구",
                font: FONT_NAME,
                size: 18,
                color: "1D4ED8",
                bold: true,
                underline: { type: UnderlineType.SINGLE, color: "1D4ED8" },
              }),
            ],
          }),
          shinguTable,

          // ===== PAGE BREAK -> PAGE 2: 개정 전문 + 부칙 템플릿 =====
          new Paragraph({
            children: [new PageBreak()],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [
              new TextRun({
                text: `「${regulationName}」 일부개정안 전문`,
                font: FONT_NAME,
                size: 30,
                bold: true,
                color: "0F172A",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: `${articleNumber}(${articleTitle})`,
                font: FONT_NAME,
                size: 22,
                bold: true,
                color: "0F172A",
              }),
            ],
          }),
          ...createLineParagraphs(revisedText, 21),

          // Addenda (부칙) Template
          new Paragraph({
            spacing: { before: 420, after: 120 },
            border: {
              top: {
                style: BorderStyle.SINGLE,
                size: 6,
                color: "CBD5E1",
                space: 12,
              },
            },
            children: [
              new TextRun({
                text: "부칙 <제000호, 2026. 00. 00.>",
                font: FONT_NAME,
                size: 21,
                bold: true,
                color: "0F172A",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 100, line: 300 },
            children: [
              new TextRun({
                text: "이 규정은 공포한 날부터 시행한다.",
                font: FONT_NAME,
                size: 21,
                color: "1E293B",
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeRegName = regulationName.replace(/[\\/:*?"<>|]/g, "");
  const safeArtNum = articleNumber.replace(/[\\/:*?"<>|]/g, "");
  link.href = url;
  link.download = `${safeRegName}_${safeArtNum}_신구대조표_및_전문.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

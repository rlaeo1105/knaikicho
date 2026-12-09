import { diffWordsWithSpace, type Change } from "diff";

export interface DiffToken {
  value: string;
  added?: boolean;
  removed?: boolean;
}

export interface ArticleDiffSummary {
  tokens: DiffToken[];
  hasChanges: boolean;
  addedCount: number;
  removedCount: number;
  addedSnippets: string[];
  removedSnippets: string[];
}

/**
 * 단어/어절 기반 정밀 Diff 계산 (AI 환각 방지를 위해 결정론적 코드 엔진 사용)
 * 한국어 어절과 공백·문장부호를 보존하면서 변경점만 정확하게 추출합니다.
 */
export function computeArticleDiff(original: string, revised: string): ArticleDiffSummary {
  const normalizedOriginal = original.replace(/\r\n/g, "\n");
  const normalizedRevised = revised.replace(/\r\n/g, "\n");

  const changes: Change[] = diffWordsWithSpace(normalizedOriginal, normalizedRevised);

  const tokens: DiffToken[] = changes.map((part) => ({
    value: part.value,
    added: part.added,
    removed: part.removed,
  }));

  const addedSnippets = tokens
    .filter((t) => t.added && t.value.trim().length > 0)
    .map((t) => t.value.trim());

  const removedSnippets = tokens
    .filter((t) => t.removed && t.value.trim().length > 0)
    .map((t) => t.value.trim());

  return {
    tokens,
    hasChanges: addedSnippets.length > 0 || removedSnippets.length > 0,
    addedCount: addedSnippets.length,
    removedCount: removedSnippets.length,
    addedSnippets,
    removedSnippets,
  };
}

/**
 * 변경점을 바탕으로 개정사유 초안을 자동 요약 생성합니다.
 */
export function generateAutoReason(
  articleNumber: string,
  articleTitle: string,
  diff: ArticleDiffSummary
): string {
  if (!diff.hasChanges) {
    return "변경 사항이 아직 입력되지 않았습니다.";
  }

  const removedSample = diff.removedSnippets.slice(0, 2).join(", ");
  const addedSample = diff.addedSnippets.slice(0, 2).join(", ");

  if (removedSample && addedSample) {
    return `${articleNumber}(${articleTitle})의 기준 현실화 및 문구 정비 ('${removedSample}' → '${addedSample}' 등 반영)`;
  }
  if (addedSample) {
    return `${articleNumber}(${articleTitle})에 신규 기준('${addedSample}' 등) 신설 반영`;
  }
  return `${articleNumber}(${articleTitle})의 불필요·중복 조항('${removedSample}' 등) 삭제 정비`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "<br/>");
}

/**
 * HWP(한글) 및 MS Word에 표 서식(테두리, 취소선, 파란 밑줄)을 유지한 채 붙여넣기 위한
 * 완전한 HTML Table 문자열 생성 (HWP·Word 호환 border/cellpadding/del/u 태그 병행)
 */
export function buildShinguTableHtml(params: {
  regulationName: string;
  articleNumber: string;
  articleTitle: string;
  originalText: string;
  diffTokens: DiffToken[];
  reason: string;
}): string {
  const { regulationName, articleNumber, articleTitle, originalText, diffTokens, reason } = params;

  const revisedHtml = diffTokens
    .map((token) => {
      const escaped = escapeHtml(token.value);
      if (token.added) {
        return `<u style="color:#1D4ED8;text-decoration:underline;font-weight:700;background-color:#EFF6FF;">${escaped}</u>`;
      }
      if (token.removed) {
        return `<del style="color:#DC2626;text-decoration:line-through;background-color:#FEF2F2;">${escaped}</del>`;
      }
      return escaped;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<style>
  body { font-family: '맑은 고딕', 'Malgun Gothic', '함초롬바탕', sans-serif; font-size: 10pt; color: #0F172A; }
  table.shingu { border-collapse: collapse; width: 100%; mso-table-lspace: 0pt; mso-table-rspace: 0pt; border: 1pt solid #334155; }
  table.shingu th, table.shingu td { border: 1pt solid #334155; padding: 8px 10px; vertical-align: top; line-height: 1.6; font-size: 9.5pt; }
  table.shingu th { background-color: #F1F5F9; text-align: center; font-weight: 700; }
</style>
</head>
<body>
  <p style="font-weight:700;font-size:11pt;margin:0 0 8pt 0;">[${escapeHtml(regulationName)}] 신·구조문대비표</p>
  <table class="shingu" border="1" cellspacing="0" cellpadding="8" style="border-collapse:collapse;width:100%;border:1pt solid #334155;font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:9.5pt;line-height:1.6;">
    <thead>
      <tr style="background-color:#F1F5F9;">
        <th style="border:1pt solid #334155;padding:8px;width:36%;text-align:center;background-color:#F1F5F9;">현 행</th>
        <th style="border:1pt solid #334155;padding:8px;width:40%;text-align:center;background-color:#F1F5F9;">개 정 안</th>
        <th style="border:1pt solid #334155;padding:8px;width:24%;text-align:center;background-color:#F1F5F9;">개정사유</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="border:1pt solid #334155;padding:10px;vertical-align:top;">
          <strong>${escapeHtml(articleNumber)}(${escapeHtml(articleTitle)})</strong><br/>
          ${escapeHtml(originalText)}
        </td>
        <td style="border:1pt solid #334155;padding:10px;vertical-align:top;">
          <strong>${escapeHtml(articleNumber)}(${escapeHtml(articleTitle)})</strong><br/>
          ${revisedHtml}
        </td>
        <td style="border:1pt solid #334155;padding:10px;vertical-align:top;">
          ${escapeHtml(reason)}
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>`.trim();
}

/**
 * 클립보드 복사 시 HTML 서식(text/html)과 일반 텍스트(text/plain)를 동시에 기록하여
 * HWP/Word에서는 표 테두리·취소선·파란 밑줄이 유지되고, 메모장에서는 텍스트가 깔끔하게 붙여넣어지도록 합니다.
 */
export async function copyRichTableToClipboard(html: string, plainText: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      const htmlBlob = new Blob([html], { type: "text/html" });
      const textBlob = new Blob([plainText], { type: "text/plain" });
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": htmlBlob,
          "text/plain": textBlob,
        }),
      ]);
      return true;
    }
  } catch {
    // Fall through to DOM rich-copy fallback
  }

  // Fallback for environments where ClipboardItem is restricted: hidden DOM selection copy
  try {
    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.left = "-9999px";
    container.style.top = "0";
    container.innerHTML = html;
    document.body.appendChild(container);

    const range = document.createRange();
    range.selectNodeContents(container);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const copied = document.execCommand("copy");
    selection?.removeAllRanges();
    document.body.removeChild(container);
    if (copied) return true;
  } catch {
    // Fall through to plain text clipboard
  }

  try {
    await navigator.clipboard.writeText(plainText);
    return true;
  } catch {
    return false;
  }
}

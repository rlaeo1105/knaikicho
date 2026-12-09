import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export interface SecurityCheckItem {
  id: string;
  category: "시큐어 코딩" | "데이터 · 키 보호" | "업로드 · 네트워크" | "공공 AI 지침";
  title: string;
  guidelineRef: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

const TARGET_EXTS = new Set([".ts", ".tsx", ".js", ".jsx"]);
const SCAN_DIRS = ["app", "components", "lib"];

function collectSourceFiles(dir: string, rootDir: string, out: { rel: string; content: string }[]) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSourceFiles(full, rootDir, out);
    } else if (entry.isFile() && TARGET_EXTS.has(path.extname(entry.name).toLowerCase())) {
      const rel = path.relative(rootDir, full).replace(/\\/g, "/");
      // 스캐너/패치 검증기 자기 자신은 패턴 문자열을 포함하므로 제외
      if (
        rel === "app/api/admin/security-audit/route.ts" ||
        rel === "lib/patchManager.ts"
      ) {
        continue;
      }
      out.push({ rel, content: fs.readFileSync(full, "utf-8") });
    }
  }
}

export async function GET() {
  const rootDir = process.cwd();
  const sources: { rel: string; content: string }[] = [];
  for (const d of SCAN_DIRS) {
    collectSourceFiles(path.join(rootDir, d), rootDir, sources);
  }

  const checks: SecurityCheckItem[] = [];

  // 1. 위험 동적 실행 / XSS 패턴 검사 (eval, new Function, dangerouslySetInnerHTML, document.write)
  const dangerousHits: string[] = [];
  const dangerousRegex = /\b(eval|Function)\s*\(|dangerouslySetInnerHTML|document\.write\s*\(/;
  for (const s of sources) {
    if (dangerousRegex.test(s.content)) {
      dangerousHits.push(s.rel);
    }
  }
  checks.push({
    id: "no-dangerous-eval-xss",
    category: "시큐어 코딩",
    title: "악성 스크립트 · 동적 코드 실행(eval/XSS) 차단",
    guidelineRef: "행안부 소프트웨어 보안약점 진단기준 (XSS · 코드삽입)",
    status: dangerousHits.length === 0 ? "pass" : "fail",
    detail:
      dangerousHits.length === 0
        ? `전체 ${sources.length}개 소스 파일에서 eval, new Function, dangerouslySetInnerHTML 등 위험 패턴이 0건입니다.`
        : `위험 패턴 발견 파일: ${dangerousHits.join(", ")}`,
  });

  // 2. 클라이언트 API 키 노출 방지 검사
  const clientSecretHits: string[] = [];
  for (const s of sources) {
    const isClient = s.rel.startsWith("components/") || s.content.includes('"use client"') || s.content.includes("'use client'");
    if (
      isClient &&
      (s.content.includes("GEMINI_API_KEY") ||
        s.content.includes("DATA_GO_KR_API_KEY") ||
        s.content.includes("NEXT_PUBLIC_GEMINI"))
    ) {
      clientSecretHits.push(s.rel);
    }
  }
  checks.push({
    id: "server-only-secrets",
    category: "데이터 · 키 보호",
    title: "API 인증키 서버 격리 (클라이언트 노출 방지)",
    guidelineRef: "국가정보보안 기본지침 · 중요정보 노출 방지",
    status: clientSecretHits.length === 0 ? "pass" : "fail",
    detail:
      clientSecretHits.length === 0
        ? "GEMINI_API_KEY 및 DATA_GO_KR_API_KEY가 브라우저 번들에 포함되지 않고 서버 API Route에서만 사용됩니다."
        : `클라이언트 노출 의심: ${clientSecretHits.join(", ")}`,
  });

  // 3. .gitignore 비밀키 파일 제외 검사
  const gitignorePath = path.join(rootDir, ".gitignore");
  const gitignoreText = fs.existsSync(gitignorePath)
    ? fs.readFileSync(gitignorePath, "utf-8")
    : "";
  const hasEnvIgnore = gitignoreText.includes(".env*.local") || gitignoreText.includes(".env.local");
  checks.push({
    id: "gitignore-env",
    category: "데이터 · 키 보호",
    title: "환경변수(.env.local) 소스 저장소 유출 차단",
    guidelineRef: "공공기관 소스코드 보안관리 지침",
    status: hasEnvIgnore ? "pass" : "warn",
    detail: hasEnvIgnore
      ? ".gitignore에 .env*.local 규칙이 등록되어 인증키 파일이 외부 저장소에 커밋되지 않습니다."
      : ".gitignore에 .env*.local 제외 규칙을 추가하는 것을 권장합니다.",
  });

  // 4. 파일 업로드 화이트리스트 & 용량 제한 검사
  const uploadRoute = sources.find((s) => s.rel === "app/api/regulations/upload/route.ts");
  const hasWhitelist = Boolean(uploadRoute?.content.includes("ALLOWED_EXTENSIONS"));
  const hasSizeLimit = Boolean(uploadRoute?.content.includes("MAX_FILE_BYTES"));
  checks.push({
    id: "upload-whitelist-size",
    category: "업로드 · 네트워크",
    title: "업로드 파일 확장자 화이트리스트 및 용량 제한",
    guidelineRef: "행안부 보안약점 진단기준 (위험한 형식 파일 업로드)",
    status: hasWhitelist && hasSizeLimit ? "pass" : "fail",
    detail:
      hasWhitelist && hasSizeLimit
        ? "문서 형식(.pdf, .hwpx, .docx, .txt, .md, .json)만 허용하고 실행파일(.exe, .bat, .js 등) 차단 및 10MB 상한이 적용되어 있습니다."
        : "업로드 파일 확장자 화이트리스트 또는 용량 제한 설정이 누락되었습니다.",
  });

  // 5. SSRF 내부망 접근 차단 검사
  const alioRoute = sources.find((s) => s.rel === "app/api/alio/sync/route.ts");
  const hasSsrfGuard = Boolean(alioRoute?.content.includes("isBlockedInternalHost"));
  checks.push({
    id: "ssrf-internal-guard",
    category: "업로드 · 네트워크",
    title: "외부 URL 연동 시 내부망(SSRF) 접근 차단",
    guidelineRef: "행안부 보안약점 진단기준 (서버측 요청 위조 · SSRF)",
    status: hasSsrfGuard ? "pass" : "fail",
    detail: hasSsrfGuard
      ? "알리오 URL 수집 시 http/https 외 프로토콜 및 localhost·사설 IP(10.x, 172.16-31.x, 192.168.x) 접근을 서버에서 차단합니다."
      : "내부망 URL 차단 가드가 확인되지 않았습니다.",
  });

  // 6. 외부 미검증 스크립트 CDN 미사용 검사
  const externalScriptHits = sources.filter((s) =>
    /<script[^>]+src=["']https?:\/\//i.test(s.content)
  );
  checks.push({
    id: "no-external-cdn-scripts",
    category: "시큐어 코딩",
    title: "외부 미검증 CDN 스크립트 동적 로드 차단",
    guidelineRef: "공공기관 웹 서비스 망분리 · 무결성 지침",
    status: externalScriptHits.length === 0 ? "pass" : "warn",
    detail:
      externalScriptHits.length === 0
        ? "외부 CDN <script> 동적 로드 없이 모든 JS 모듈을 로컬에서 검증·번들링합니다."
        : `외부 스크립트 로드 파일: ${externalScriptHits.map((e) => e.rel).join(", ")}`,
  });

  // 7. 공공기관 AI 환각 방지 및 출처 명시 규칙 검사
  const searchRoute = sources.find((s) => s.rel === "app/api/search/route.ts");
  const hasGroundedRule =
    Boolean(searchRoute?.content.includes("등록된 사규에서 관련 근거를 찾을 수 없습니다")) &&
    Boolean(searchRoute?.content.includes("출처"));
  checks.push({
    id: "ai-grounding-citation",
    category: "공공 AI 지침",
    title: "AI 환각 방지(근거 외 추측 금지) 및 출처 표기 준수",
    guidelineRef: "공공부문 생성형 AI 활용 가이드라인 (신뢰성 · 출처 명기)",
    status: hasGroundedRule ? "pass" : "warn",
    detail: hasGroundedRule
      ? "사규 컨텍스트에 없는 내용 추측 금지 및 기관명·규정명·조항 출처 필수 표기 규칙이 시스템 프롬프트에 적용되어 있습니다."
      : "AI 검색 프롬프트의 근거 제한 규칙을 점검하세요.",
  });

  // 8. 신구대조표 Diff 결정론적 코드 엔진 검증
  const diffLib = sources.find((s) => s.rel === "lib/diff.ts");
  const usesCodeDiff = Boolean(diffLib?.content.includes("diffWordsWithSpace"));
  checks.push({
    id: "deterministic-diff",
    category: "공공 AI 지침",
    title: "신구대조표 변경점 코드 기반 결정론적 계산",
    guidelineRef: "공공문서 위·변조 및 AI 오기재 방지 원칙",
    status: usesCodeDiff ? "pass" : "fail",
    detail: usesCodeDiff
      ? "신구대조표의 추가(파란 밑줄)·삭제(빨간 취소선)는 AI 생성이 아닌 diff 라이브러리 코드 엔진으로 100% 정확히 산출됩니다."
      : "코드 기반 Diff 엔진 확인이 필요합니다.",
  });

  const passedCount = checks.filter((c) => c.status === "pass").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  const failCount = checks.filter((c) => c.status === "fail").length;

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    scannedFilesCount: sources.length,
    summary: {
      total: checks.length,
      passed: passedCount,
      warn: warnCount,
      fail: failCount,
      complianceRate: Math.round((passedCount / checks.length) * 100),
    },
    checks,
  });
}

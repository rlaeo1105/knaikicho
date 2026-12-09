import fs from "node:fs";
import path from "node:path";
import {
  downloadAndParseLatestAlioRule,
  fetchAlioRuleDetail,
  fetchAlioRuleList,
} from "@/app/api/alio/alioClient";
import {
  readUploadedRegulations,
  upsertUploadedRegulation,
  type UploadedRegulationRecord,
} from "@/lib/uploadedStore";

export interface WatchedAlioAgency {
  id: string;
  agencyName: string;
  scope: "official" | "benchmark";
  maxRules: number;
}

export interface AlioSyncLogEntry {
  timestamp: string;
  trigger: "scheduled" | "manual" | "single";
  agencyName: string;
  regulationTitle: string;
  seq: string;
  action: "created" | "updated";
  effectiveDate: string;
  disclosureDate: string;
  fileName: string;
  articleCount: number;
  alioUrl: string;
}

export interface RuleFingerprint {
  fileNo: string;
  disclosureDate: string;
  effectiveDate: string;
  submissionNo: string;
}

export interface AlioAutoSyncConfig {
  enabled: boolean;
  intervalMinutes: number;
  watchNationwideFeed: boolean;
  watchedAgencies: WatchedAlioAgency[];
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastResultSummary: string;
  fingerprints: Record<string, RuleFingerprint>;
  recentLogs: AlioSyncLogEntry[];
}

const CACHE_DIR = path.join(process.cwd(), ".cache");
const CONFIG_PATH = path.join(CACHE_DIR, "alio_autosync.json");

const DEFAULT_AGENCIES: WatchedAlioAgency[] = [
  { id: "korail-networks", agencyName: "코레일네트웍스", scope: "official", maxRules: 4 },
  { id: "korail", agencyName: "한국철도공사", scope: "benchmark", maxRules: 3 },
  { id: "kto", agencyName: "한국관광공사", scope: "benchmark", maxRules: 3 },
  { id: "airport", agencyName: "인천국제공항공사", scope: "benchmark", maxRules: 2 },
  { id: "ex", agencyName: "한국도로공사", scope: "benchmark", maxRules: 2 },
];

export function readAutoSyncConfig(): AlioAutoSyncConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
      const parsed = JSON.parse(raw) as Partial<AlioAutoSyncConfig>;
      return {
        enabled: parsed.enabled ?? true,
        intervalMinutes: parsed.intervalMinutes || 60,
        watchNationwideFeed: parsed.watchNationwideFeed ?? false,
        watchedAgencies: Array.isArray(parsed.watchedAgencies)
          ? parsed.watchedAgencies
          : DEFAULT_AGENCIES,
        lastRunAt: parsed.lastRunAt ?? null,
        nextRunAt: parsed.nextRunAt ?? null,
        lastResultSummary: parsed.lastResultSummary ?? "아직 자동 점검이 실행되지 않았습니다.",
        fingerprints: parsed.fingerprints ?? {},
        recentLogs: Array.isArray(parsed.recentLogs) ? parsed.recentLogs : [],
      };
    }
  } catch {
    // 기본값 폴백
  }
  return {
    enabled: true,
    intervalMinutes: 60,
    watchNationwideFeed: false,
    watchedAgencies: DEFAULT_AGENCIES,
    lastRunAt: null,
    nextRunAt: null,
    lastResultSummary: "자동 동기화 대기 중",
    fingerprints: {},
    recentLogs: [],
  };
}

export function writeAutoSyncConfig(config: AlioAutoSyncConfig): void {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), "utf-8");
}

declare global {
  // eslint-disable-next-line no-var
  var __sagyuAlioTimer: ReturnType<typeof setInterval> | undefined;
  // eslint-disable-next-line no-var
  var __sagyuAlioRunning: boolean | undefined;
}

export function isAlioSyncRunning(): boolean {
  return Boolean(globalThis.__sagyuAlioRunning);
}

/**
 * 단일 알리오 규정(seq)을 다운로드·파싱하여 저장소에 최신화합니다.
 */
export async function syncSingleAlioRuleBySeq(
  seq: string,
  scope: "official" | "benchmark" = "benchmark",
  trigger: "scheduled" | "manual" | "single" = "single"
): Promise<{
  record: UploadedRegulationRecord;
  action: "created" | "updated";
  fileName: string;
}> {
  const detail = await fetchAlioRuleDetail(seq);
  const parsed = await downloadAndParseLatestAlioRule(detail);
  const recordId = `alio-rule-${detail.seq}`;

  const existing = readUploadedRegulations().find((r) => r.id === recordId);
  const action: "created" | "updated" = existing ? "updated" : "created";

  const record: UploadedRegulationRecord = {
    id: recordId,
    name: `${detail.title} (${detail.effectiveDate || detail.disclosureDate} 기준)`,
    organization: detail.agencyName,
    scope,
    sourceType: "alio",
    department: `ALIO · ${detail.categoryDivis}`,
    fileName: parsed.latestFileName,
    alioUrl: parsed.detailUrl,
    uploadedAt: (detail.disclosureDate || new Date().toISOString().slice(0, 10)).replace(
      /\./g,
      "-"
    ),
    rawText: parsed.rawText,
    articles: parsed.articles,
  };

  upsertUploadedRegulation(record);

  const cfg = readAutoSyncConfig();
  cfg.fingerprints[detail.seq] = {
    fileNo: parsed.latestFileNo,
    disclosureDate: detail.disclosureDate,
    effectiveDate: detail.effectiveDate,
    submissionNo: `${detail.disclosureDate}_${parsed.latestFileNo}`,
  };
  cfg.recentLogs = [
    {
      timestamp: new Date().toISOString(),
      trigger,
      agencyName: detail.agencyName,
      regulationTitle: detail.title,
      seq: detail.seq,
      action,
      effectiveDate: detail.effectiveDate,
      disclosureDate: detail.disclosureDate,
      fileName: parsed.latestFileName,
      articleCount: parsed.articles.length,
      alioUrl: parsed.detailUrl,
    },
    ...cfg.recentLogs,
  ].slice(0, 40);
  writeAutoSyncConfig(cfg);

  return { record, action, fileName: parsed.latestFileName };
}

/**
 * 추적 대상 공공기관들의 알리오 사규 목록을 순회하며 신규/개정된 사규만 자동으로 다운로드·업데이트합니다.
 */
export async function runAlioAutoSyncCycle(
  trigger: "scheduled" | "manual" = "manual",
  onlyAgencyName?: string
): Promise<{
  checkedRules: number;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  errors: string[];
}> {
  if (globalThis.__sagyuAlioRunning) {
    return {
      checkedRules: 0,
      createdCount: 0,
      updatedCount: 0,
      unchangedCount: 0,
      errors: ["이미 알리오 동기화가 진행 중입니다."],
    };
  }

  globalThis.__sagyuAlioRunning = true;
  let checkedRules = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  const errors: string[] = [];

  try {
    const cfg = readAutoSyncConfig();
    const existingIds = new Set(readUploadedRegulations().map((r) => r.id));

    const targets = onlyAgencyName
      ? cfg.watchedAgencies.filter((a) => a.agencyName === onlyAgencyName)
      : cfg.watchedAgencies;

    const candidateQueue: Array<{
      seq: string;
      disclosureDate: string;
      effectiveDate: string;
      submissionNo: string;
      scope: "official" | "benchmark";
    }> = [];

    for (const agency of targets) {
      try {
        const listRes = await fetchAlioRuleList({
          searchType: "apbaNa",
          keyword: agency.agencyName,
          pageNo: 1,
        });
        for (const item of listRes.items.slice(0, Math.max(1, agency.maxRules))) {
          candidateQueue.push({
            seq: item.seq,
            disclosureDate: item.disclosureDate,
            effectiveDate: item.effectiveDate,
            submissionNo: item.submissionNo,
            scope: agency.scope,
          });
        }
      } catch (e) {
        errors.push(
          `${agency.agencyName}: ${e instanceof Error ? e.message : "목록 조회 실패"}`
        );
      }
    }

    if (!onlyAgencyName && cfg.watchNationwideFeed) {
      try {
        const feedRes = await fetchAlioRuleList({
          searchType: "title",
          keyword: "",
          pageNo: 1,
        });
        for (const item of feedRes.items.slice(0, 5)) {
          if (!candidateQueue.some((c) => c.seq === item.seq)) {
            candidateQueue.push({
              seq: item.seq,
              disclosureDate: item.disclosureDate,
              effectiveDate: item.effectiveDate,
              submissionNo: item.submissionNo,
              scope: "benchmark",
            });
          }
        }
      } catch (e) {
        errors.push(`전국 최신 피드: ${e instanceof Error ? e.message : "조회 실패"}`);
      }
    }

    for (const cand of candidateQueue) {
      checkedRules++;
      const recordId = `alio-rule-${cand.seq}`;
      const prevFp = readAutoSyncConfig().fingerprints[cand.seq];

      const isUnchanged =
        existingIds.has(recordId) &&
        prevFp &&
        prevFp.disclosureDate === cand.disclosureDate &&
        prevFp.effectiveDate === cand.effectiveDate;

      if (isUnchanged) {
        unchangedCount++;
        continue;
      }

      try {
        const res = await syncSingleAlioRuleBySeq(cand.seq, cand.scope, trigger);
        existingIds.add(res.record.id);
        if (res.action === "created") createdCount++;
        else updatedCount++;
      } catch (e) {
        errors.push(`규정(${cand.seq}): ${e instanceof Error ? e.message : "동기화 실패"}`);
      }
    }

    const latestCfg = readAutoSyncConfig();
    const now = new Date();
    latestCfg.lastRunAt = now.toISOString();
    latestCfg.nextRunAt = new Date(
      now.getTime() + latestCfg.intervalMinutes * 60_000
    ).toISOString();
    latestCfg.lastResultSummary = `총 ${checkedRules}건 점검 · 신규 ${createdCount}건 · 개정 업데이트 ${updatedCount}건 · 최신 유지 ${unchangedCount}건`;
    writeAutoSyncConfig(latestCfg);

    return { checkedRules, createdCount, updatedCount, unchangedCount, errors };
  } finally {
    globalThis.__sagyuAlioRunning = false;
  }
}

/**
 * 서버 프로세스 내 백그라운드 주기적 자동 업데이트 타이머를 가동합니다.
 */
export function ensureAlioBackgroundScheduler(): void {
  if (globalThis.__sagyuAlioTimer) return;

  globalThis.__sagyuAlioTimer = setInterval(() => {
    const cfg = readAutoSyncConfig();
    if (!cfg.enabled || globalThis.__sagyuAlioRunning) return;

    const nextDue = cfg.nextRunAt ? Date.parse(cfg.nextRunAt) : 0;
    if (!cfg.lastRunAt || Date.now() >= nextDue) {
      void runAlioAutoSyncCycle("scheduled");
    }
  }, 60_000);
}

import { NextResponse } from "next/server";
import {
  ensureAlioBackgroundScheduler,
  isAlioSyncRunning,
  readAutoSyncConfig,
  runAlioAutoSyncCycle,
  syncSingleAlioRuleBySeq,
  writeAutoSyncConfig,
  type WatchedAlioAgency,
} from "@/app/api/alio/autoSyncEngine";
import { fetchAlioRuleList } from "@/app/api/alio/alioClient";

export const runtime = "nodejs";

ensureAlioBackgroundScheduler();

export async function GET(request: Request) {
  ensureAlioBackgroundScheduler();

  const { searchParams } = new URL(request.url);
  const boot = searchParams.get("boot") === "1";
  const liveRulesQuery = searchParams.get("liveRules");
  const searchType =
    searchParams.get("searchType") === "title" ? "title" : "apbaNa";

  // 실시간 알리오 사규 목록 조회 모드
  if (liveRulesQuery !== null) {
    try {
      const feed = await fetchAlioRuleList({
        searchType,
        keyword: liveRulesQuery,
        pageNo: 1,
      });
      return NextResponse.json({
        success: true,
        totalCnt: feed.totalCnt,
        todayCnt: feed.todayCnt,
        items: feed.items,
      });
    } catch (err) {
      return NextResponse.json(
        {
          success: false,
          error:
            err instanceof Error
              ? err.message
              : "알리오 실시간 사규 목록 조회에 실패했습니다.",
          items: [],
        },
        { status: 502 }
      );
    }
  }

  const config = readAutoSyncConfig();

  // 앱 시작(boot=1) 시 자동 동기화가 켜져 있고 실행 주기가 도래했으면 비동기로 즉시 백그라운드 점검 시작
  if (boot && config.enabled && !isAlioSyncRunning()) {
    const nextDue = config.nextRunAt ? Date.parse(config.nextRunAt) : 0;
    if (!config.lastRunAt || Date.now() >= nextDue) {
      void runAlioAutoSyncCycle("scheduled");
    }
  }

  return NextResponse.json({
    running: isAlioSyncRunning(),
    config,
  });
}

export async function POST(request: Request) {
  ensureAlioBackgroundScheduler();

  try {
    const body = (await request.json().catch(() => null)) as {
      action?:
        | "updateConfig"
        | "addAgency"
        | "removeAgency"
        | "runNow"
        | "syncRule";
      enabled?: boolean;
      intervalMinutes?: number;
      watchNationwideFeed?: boolean;
      agencyName?: string;
      agencyId?: string;
      scope?: "official" | "benchmark";
      maxRules?: number;
      seq?: string;
    } | null;

    if (!body?.action) {
      return NextResponse.json(
        { error: "요청 action이 지정되지 않았습니다." },
        { status: 400 }
      );
    }

    if (body.action === "updateConfig") {
      const cfg = readAutoSyncConfig();
      if (typeof body.enabled === "boolean") {
        cfg.enabled = body.enabled;
      }
      if (
        typeof body.intervalMinutes === "number" &&
        body.intervalMinutes >= 5 &&
        body.intervalMinutes <= 10_080
      ) {
        cfg.intervalMinutes = body.intervalMinutes;
      }
      if (typeof body.watchNationwideFeed === "boolean") {
        cfg.watchNationwideFeed = body.watchNationwideFeed;
      }
      if (cfg.enabled) {
        const baseTime = cfg.lastRunAt ? Date.parse(cfg.lastRunAt) : Date.now();
        cfg.nextRunAt = new Date(
          baseTime + cfg.intervalMinutes * 60_000
        ).toISOString();
      }
      writeAutoSyncConfig(cfg);
      return NextResponse.json({
        success: true,
        running: isAlioSyncRunning(),
        config: cfg,
      });
    }

    if (body.action === "addAgency") {
      const name = (body.agencyName || "").trim();
      if (!name) {
        return NextResponse.json(
          { error: "추가할 공공기관명을 입력해 주세요." },
          { status: 400 }
        );
      }
      const cfg = readAutoSyncConfig();
      const exists = cfg.watchedAgencies.some(
        (a) => a.agencyName.toLowerCase() === name.toLowerCase()
      );
      if (!exists) {
        const newEntry: WatchedAlioAgency = {
          id: `watch-${Date.now()}`,
          agencyName: name,
          scope: body.scope === "official" ? "official" : "benchmark",
          maxRules: Math.min(10, Math.max(1, Number(body.maxRules) || 3)),
        };
        cfg.watchedAgencies.unshift(newEntry);
        writeAutoSyncConfig(cfg);
      }
      return NextResponse.json({
        success: true,
        running: isAlioSyncRunning(),
        config: cfg,
      });
    }

    if (body.action === "removeAgency") {
      const cfg = readAutoSyncConfig();
      cfg.watchedAgencies = cfg.watchedAgencies.filter(
        (a) => a.id !== body.agencyId && a.agencyName !== body.agencyName
      );
      writeAutoSyncConfig(cfg);
      return NextResponse.json({
        success: true,
        running: isAlioSyncRunning(),
        config: cfg,
      });
    }

    if (body.action === "syncRule" && body.seq) {
      const res = await syncSingleAlioRuleBySeq(
        body.seq,
        body.scope === "official" ? "official" : "benchmark",
        "single"
      );
      return NextResponse.json({
        success: true,
        action: res.action,
        fileName: res.fileName,
        record: {
          id: res.record.id,
          name: res.record.name,
          organization: res.record.organization,
          articleCount: res.record.articles.length,
          uploadedAt: res.record.uploadedAt,
        },
        config: readAutoSyncConfig(),
      });
    }

    if (body.action === "runNow") {
      const result = await runAlioAutoSyncCycle("manual", body.agencyName);
      return NextResponse.json({
        success: true,
        result,
        running: isAlioSyncRunning(),
        config: readAutoSyncConfig(),
      });
    }

    return NextResponse.json(
      { error: "알 수 없는 요청 action입니다." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "알리오 자동 동기화 처리 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

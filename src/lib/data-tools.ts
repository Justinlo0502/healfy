// Server-side data tools for the Healfy MCP server (mcp-server/index.ts).
// Every function takes an athleteId resolved server-side — the client never
// supplies one — so a tool call can only touch that athlete's own data.

import { db } from "@/lib/db";
import { acwr, hrZoneBoundaries, timeInHrZones, type StreamData } from "@/lib/insights";

const DEFAULT_LTHR = 160;

// ---------------------------------------------------------------------
// Implementations
// ---------------------------------------------------------------------

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function getRecentActivities(athleteId: string, args: { limit?: number; days?: number }) {
  const limit = typeof args.limit === "number" && args.limit > 0 ? Math.min(args.limit, 50) : 10;

  const activities = await db.activity.findMany({
    where: {
      athleteId,
      ...(typeof args.days === "number" && args.days > 0 ? { startTime: { gte: daysAgo(args.days) } } : {}),
    },
    orderBy: { startTime: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      type: true,
      startTime: true,
      distanceMeters: true,
      movingTimeSec: true,
      avgHR: true,
      avgPaceSecPerKm: true,
      trainingLoad: true,
      aerobicEfficiency: true,
      hrDriftPct: true,
    },
  });

  return { count: activities.length, activities };
}

async function getActivityDetail(athleteId: string, args: { activityId?: string }) {
  if (!args.activityId) {
    return { error: "activityId is required" };
  }

  const activity = await db.activity.findFirst({
    where: { id: args.activityId, athleteId },
  });

  if (!activity) {
    return { error: `No activity found with id ${args.activityId} for this athlete.` };
  }

  const athlete = await db.athlete.findUnique({ where: { id: athleteId }, select: { lthr: true } });
  const lthr = athlete?.lthr ?? DEFAULT_LTHR;

  const stream = (activity.streamData as unknown as StreamData | null) ?? null;
  const zoneSeconds = stream ? timeInHrZones(stream, lthr) : null;
  const boundaries = hrZoneBoundaries(lthr);

  const hrZoneBreakdown = zoneSeconds
    ? boundaries.map((z) => ({
        zone: z.zone,
        label: z.label,
        lowBpm: z.lowBpm,
        highBpm: z.highBpm,
        seconds: zoneSeconds[z.zone],
      }))
    : null;

  return {
    id: activity.id,
    name: activity.name,
    type: activity.type,
    startTime: activity.startTime,
    distanceMeters: activity.distanceMeters,
    movingTimeSec: activity.movingTimeSec,
    avgHR: activity.avgHR,
    maxHR: activity.maxHR,
    avgPaceSecPerKm: activity.avgPaceSecPerKm,
    trainingLoad: activity.trainingLoad,
    aerobicEfficiency: activity.aerobicEfficiency,
    hrDriftPct: activity.hrDriftPct,
    lthrUsed: lthr,
    lthrIsDefaultFallback: !athlete?.lthr,
    hrZoneBreakdown,
    hrZoneBreakdownNote: hrZoneBreakdown
      ? null
      : "No heart-rate stream data available for this activity, so a zone breakdown could not be computed.",
  };
}

async function getTrainingLoadStatus(athleteId: string) {
  const activities = await db.activity.findMany({
    where: {
      athleteId,
      trainingLoad: { not: null },
      startTime: { gte: daysAgo(35) },
    },
    select: { startTime: true, trainingLoad: true },
    orderBy: { startTime: "desc" },
  });

  const loads = activities.map((a) => ({ date: a.startTime, trainingLoad: a.trainingLoad as number }));
  const result = acwr(loads);

  let summary: string;
  if (result.ratio === null) {
    summary = "Not enough training history yet (need consistent logged loads over the last 28 days) to compute a reliable acute:chronic ratio.";
  } else {
    switch (result.status) {
      case "low":
        summary = `ACWR is ${result.ratio.toFixed(2)} (low) — recent load is running well below the 28-day average, which usually means undertraining or an intentional recovery block, not overtraining risk.`;
        break;
      case "optimal":
        summary = `ACWR is ${result.ratio.toFixed(2)}, inside the generally-cited optimal 0.8-1.3 range — recent training load looks well matched to your chronic fitness.`;
        break;
      case "high":
        summary = `ACWR is ${result.ratio.toFixed(2)} (high) — recent load has climbed notably above your 28-day average; this is worth watching for fatigue and it may be time to ease up.`;
        break;
      case "danger":
        summary = `ACWR is ${result.ratio.toFixed(2)} (danger zone, >1.5) — recent load is sharply elevated versus your chronic average, a range associated with meaningfully higher injury risk in the sports-science literature. This is a genuine signal to back off.`;
        break;
    }
  }

  return { ...result, summary };
}

async function getRecoveryStatus(athleteId: string, args: { days?: number }) {
  const days = typeof args.days === "number" && args.days > 0 ? Math.min(args.days, 90) : 14;

  const metrics = await db.dailyMetric.findMany({
    where: { athleteId, date: { gte: daysAgo(days) } },
    orderBy: { date: "desc" },
    select: {
      date: true,
      bodyBattery: true,
      hrvStatus: true,
      hrvMs: true,
      restingHR: true,
      sleepScore: true,
      trainingReadiness: true,
    },
  });

  if (metrics.length === 0) {
    return {
      connected: false,
      metrics: [],
      note: "No Garmin recovery data found for this athlete — Garmin isn't connected, or no daily metrics have synced yet. Don't invent Body Battery, HRV, sleep, or readiness numbers; tell the athlete Garmin data isn't available.",
    };
  }

  return { connected: true, count: metrics.length, metrics };
}

// ---------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------

export async function executeTool(
  name: string,
  input: unknown,
  athleteId: string
): Promise<unknown> {
  const args = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;

  switch (name) {
    case "get_recent_activities":
      return getRecentActivities(athleteId, args as { limit?: number; days?: number });
    case "get_activity_detail":
      return getActivityDetail(athleteId, args as { activityId?: string });
    case "get_training_load_status":
      return getTrainingLoadStatus(athleteId);
    case "get_recovery_status":
      return getRecoveryStatus(athleteId, args as { days?: number });
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

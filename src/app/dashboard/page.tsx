import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAthlete } from "@/lib/auth";
import { db } from "@/lib/db";
import { acwr } from "@/lib/insights";
import { LB_PER_KG, daysAgo, formatDuration, startOfToday } from "@/lib/format";
import {
  PROGRAM_DAYS,
  PROGRAM_WEEKS,
  ROUTINE_PREFIX,
  dayDate,
  exercisesFor,
  schemeLabel,
  type ProgramDay,
} from "@/lib/program";
import { completedSessions, sessionKey } from "@/lib/sessions";
import ActivityListItem from "@/components/ActivityListItem";
import HevyWorkoutListItem from "@/components/HevyWorkoutListItem";
import { ArrowRight, CircleCheck, Dumbbell, Moon, Scale, Waves, Zap } from "lucide-react";

// The page an athlete opens before training: the next session with its
// loads, today's recovery, this week's work, body weight, and what was
// logged most recently. Everything deeper lives on its own page.

const RECENT_ITEMS = 5;

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

const LOAD_COPY: Record<string, { text: string; className: string }> = {
  low: { text: "Run load is low", className: "text-muted" },
  optimal: { text: "Run load is steady", className: "text-good" },
  high: { text: "Run load is climbing fast", className: "text-warn" },
  danger: { text: "Run load spiked: ease off", className: "text-danger" },
};

type Upcoming = { week: number; day: ProgramDay; date: string };

/** Today's program session, or the next one after today; null once the block is over. */
function nextSession(today: string): Upcoming | null {
  for (let week = 1; week <= PROGRAM_WEEKS; week++) {
    const days = PROGRAM_DAYS.map((day) => ({ week, day, date: dayDate(week, day) })).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const next = days.find((d) => d.date >= today);
    if (next) return next;
  }
  return null;
}

function shortDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function signedLb(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)} lb`;
}

export default async function DashboardPage() {
  const athlete = await requireAthlete();
  if (!athlete) redirect("/login");

  // Same calendar convention as the program page, so "today" matches there.
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = daysAgo(7);

  const [activities, recentLifts, programLogs, weekLifts, todayMetric, garminAccount, renphoAccount, weighIns] =
    await Promise.all([
      db.activity.findMany({
        where: { athleteId: athlete.id, startTime: { gte: daysAgo(35) } },
        orderBy: { startTime: "desc" },
      }),
      db.hevyWorkout.findMany({
        where: { athleteId: athlete.id },
        orderBy: { startTime: "desc" },
        take: RECENT_ITEMS,
      }),
      db.hevyWorkout.findMany({
        where: { athleteId: athlete.id, title: { startsWith: `${ROUTINE_PREFIX} ` } },
        select: { title: true, startTime: true },
      }),
      db.hevyWorkout.count({ where: { athleteId: athlete.id, startTime: { gte: weekAgo } } }),
      db.dailyMetric.findFirst({
        where: { athleteId: athlete.id, date: { gte: startOfToday() } },
        orderBy: { date: "desc" },
      }),
      db.garminAccount.findUnique({ where: { athleteId: athlete.id } }),
      db.renphoAccount.findUnique({ where: { athleteId: athlete.id } }),
      db.renphoMeasurement.findMany({
        where: { athleteId: athlete.id, measuredAt: { gte: daysAgo(14) } },
        orderBy: { measuredAt: "desc" },
      }),
    ]);

  // Next session
  const done = completedSessions(programLogs);
  const upcoming = nextSession(today);
  const upcomingDone = upcoming ? done.has(sessionKey(upcoming.week, upcoming.day.key)) : false;
  const upcomingExercises = upcoming
    ? exercisesFor(upcoming.day, upcoming.week).filter((ex) => ex.tier !== "MOBILITY")
    : [];

  // This week
  const thisWeekRuns = activities.filter((a) => a.startTime >= weekAgo);
  const weekDistance = thisWeekRuns.reduce((sum, a) => sum + a.distanceMeters, 0);
  const weekTime = thisWeekRuns.reduce((sum, a) => sum + a.movingTimeSec, 0);
  const load = acwr(
    activities
      .filter((a) => a.trainingLoad != null)
      .map((a) => ({ date: a.startTime, trainingLoad: a.trainingLoad as number }))
  );

  // Body weight: daily readings swing 1–3 lb with water and food, so compare weekly averages.
  const latestWeighIn = weighIns[0] ?? null;
  const thisWeekAvgLb = average(
    weighIns.filter((m) => m.measuredAt >= weekAgo).map((m) => m.weightKg * LB_PER_KG)
  );
  const lastWeekAvgLb = average(
    weighIns.filter((m) => m.measuredAt < weekAgo).map((m) => m.weightKg * LB_PER_KG)
  );
  const weeklyChangeLb =
    thisWeekAvgLb != null && lastWeekAvgLb != null ? thisWeekAvgLb - lastWeekAvgLb : null;

  // Recent: lifts and runs in one list, newest first.
  const recent = [
    ...recentLifts.map((w) => ({ kind: "lift" as const, at: w.startTime, lift: w })),
    ...activities.slice(0, RECENT_ITEMS).map((a) => ({ kind: "run" as const, at: a.startTime, run: a })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, RECENT_ITEMS);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="reveal text-balance font-display text-3xl font-semibold italic tracking-tight">
        {upcoming?.date === today ? "Today" : "Up next"}
      </h1>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Next session */}
        <section
          aria-labelledby="next-session"
          className="reveal rounded-2xl border border-line bg-surface p-5 shadow-card lg:col-span-2"
          style={{ animationDelay: "60ms" }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-muted">
              <Dumbbell className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              {upcoming ? `Week ${upcoming.week} · ${shortDay(upcoming.date)}` : "Program"}
            </p>
            <Link
              href="/dashboard/program"
              className="flex items-center gap-1 rounded-md text-sm font-medium text-accent2 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
            >
              Full program <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>

          {upcoming ? (
            <>
              <h2 id="next-session" className="mt-2 text-xl font-bold tracking-tight text-pretty">
                {upcomingDone ? (
                  <CircleCheck
                    className="mr-1.5 inline-block h-5 w-5 align-[-3px] text-good"
                    strokeWidth={2.5}
                    aria-label="Done"
                  />
                ) : null}
                {upcoming.day.title}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted">
                <span>≈{upcoming.day.minutes} min</span>
                {upcoming.day.paddle ? (
                  <span className="inline-flex items-center gap-1 text-warn">
                    <Waves className="h-3 w-3" strokeWidth={2.5} aria-hidden /> Paddle tonight
                  </span>
                ) : null}
              </p>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {upcomingExercises.map((ex, i) => {
                  const rx = ex.rx(upcoming.week);
                  return (
                    <li
                      key={`${ex.name}-${i}`}
                      className="flex flex-col gap-0.5 py-2 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                    >
                      <span className="min-w-0 font-medium">{ex.name}</span>
                      <span className="font-mono text-xs tabular-nums text-muted sm:text-right sm:text-sm">
                        {schemeLabel(rx)}
                        {rx.loadLabel ? <span className="ml-2 font-semibold text-foreground">{rx.loadLabel}</span> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p id="next-session" className="mt-3 text-sm text-muted">
              The current block is finished. Add the next one to start seeing sessions here.
            </p>
          )}
        </section>

        <div className="flex flex-col gap-4">
          {/* Recovery */}
          <section
            className="reveal rounded-2xl border border-line bg-surface p-5 shadow-card"
            style={{ animationDelay: "120ms" }}
          >
            <h2 className="flex items-center gap-2 text-sm font-medium text-muted">
              <Moon className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              Recovery
            </h2>
            {todayMetric ? (
              <dl className="mt-3 grid grid-cols-3 gap-3">
                <Stat label="Sleep" value={todayMetric.sleepScore != null ? String(todayMetric.sleepScore) : "—"} />
                <Stat label="Battery" value={todayMetric.bodyBattery != null ? String(todayMetric.bodyBattery) : "—"} />
                <div>
                  <dt className="text-xs text-muted">HRV</dt>
                  <dd className="mt-1 text-base font-bold capitalize">
                    {todayMetric.hrvStatus?.toLowerCase() ?? "—"}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-muted">
                {garminAccount ? "Nothing synced from Garmin for today yet." : (
                  <>
                    <Link href="/settings" className="font-medium text-accent2 hover:underline">
                      Connect Garmin
                    </Link>{" "}
                    to see sleep, Body Battery and HRV.
                  </>
                )}
              </p>
            )}
          </section>

          {/* Last 7 days */}
          <section
            className="reveal rounded-2xl border border-line bg-surface p-5 shadow-card"
            style={{ animationDelay: "180ms" }}
          >
            <h2 className="flex items-center gap-2 text-sm font-medium text-muted">
              <Zap className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              Last 7 days
            </h2>
            <dl className="mt-3 grid grid-cols-3 gap-3">
              <Stat label="Lifts" value={String(weekLifts)} />
              <Stat label="Runs" value={String(thisWeekRuns.length)} />
              <Stat label="km" value={weekDistance > 0 ? (weekDistance / 1000).toFixed(2) : "—"} />
            </dl>
            {thisWeekRuns.length > 0 ? (
              <p className="mt-3 text-xs text-muted">
                {formatDuration(weekTime)} running
                {load.ratio != null ? (
                  <>
                    {" · "}
                    <span className={LOAD_COPY[load.status].className}>{LOAD_COPY[load.status].text}</span>
                  </>
                ) : null}
              </p>
            ) : null}
          </section>
        </div>
      </div>

      {/* Body weight */}
      <section
        className="reveal mt-4 rounded-2xl border border-line bg-surface p-5 shadow-card"
        style={{ animationDelay: "210ms" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-medium text-muted">
            <Scale className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            Body weight
          </h2>
          {latestWeighIn ? (
            <Link
              href="/dashboard/body"
              className="flex items-center gap-1 text-sm font-medium text-accent2 hover:underline"
            >
              Trend <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          ) : null}
        </div>
        {latestWeighIn ? (
          <dl className="mt-3 grid grid-cols-3 gap-3">
            <Stat label="Latest (lb)" value={(latestWeighIn.weightKg * LB_PER_KG).toFixed(2)} />
            <Stat label="7-day avg (lb)" value={thisWeekAvgLb != null ? thisWeekAvgLb.toFixed(2) : "—"} />
            <Stat label="vs last week" value={weeklyChangeLb != null ? signedLb(weeklyChangeLb) : "—"} />
          </dl>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {renphoAccount ? "No weigh-ins in the last 14 days." : (
              <>
                <Link href="/settings" className="font-medium text-accent2 hover:underline">
                  Connect Renpho
                </Link>{" "}
                to track weigh-ins here.
              </>
            )}
          </p>
        )}
      </section>

      {/* Recent */}
      <section className="reveal mt-8" style={{ animationDelay: "240ms" }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Recent</h2>
          <div className="flex gap-4">
            <Link href="/dashboard/lifts" className="text-sm font-medium text-accent2 hover:underline">
              All lifts
            </Link>
            <Link href="/dashboard/activities" className="text-sm font-medium text-accent2 hover:underline">
              All activities
            </Link>
          </div>
        </div>
        {recent.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2">
            {recent.map((item) => (
              <li key={item.kind === "lift" ? `l-${item.lift.id}` : `r-${item.run.id}`}>
                {item.kind === "lift" ? (
                  <HevyWorkoutListItem workout={item.lift} />
                ) : (
                  <ActivityListItem activity={item.run} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Nothing logged yet. Connect Hevy or Strava in{" "}
            <Link href="/settings" className="font-medium text-accent2 hover:underline">
              Settings
            </Link>
            .
          </p>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 truncate font-mono text-lg font-bold tabular-nums tracking-tight sm:text-xl">{value}</dd>
    </div>
  );
}

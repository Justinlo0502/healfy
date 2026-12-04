import fs from "fs";
import path from "path";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAthlete } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, kgToLb } from "@/lib/format";
import HevyWorkoutListItem from "@/components/HevyWorkoutListItem";
import HevyHeatmap from "@/components/HevyHeatmap";
import HevyOneRmChart from "@/components/HevyOneRmChart";
import HevyMuscleBars from "@/components/HevyMuscleBars";
import HevyExercisePhoto from "@/components/HevyExercisePhoto";
import {
  consistencyHeatmap,
  liftStatTiles,
  muscleBalance,
  oneRepMaxSeries,
  personalRecord,
  topLifts,
} from "@/lib/hevyInsights";
import { Dumbbell } from "lucide-react";

// Strength history from synced Hevy data: one card per main lift (best set,
// best estimated 1RM and its trend), recent workouts, how consistently you
// train, and where the working sets went. The plan itself lives on /program.

const RECENT_WORKOUTS = 10;

type PhotoManifestEntry = { matched: boolean; sourceName?: string };

function loadPhotoManifest(): Record<string, PhotoManifestEntry> {
  try {
    const raw = fs.readFileSync(
      path.join(process.cwd(), "public", "hevy-photos", "manifest.json"),
      "utf8"
    );
    return JSON.parse(raw) as Record<string, PhotoManifestEntry>;
  } catch {
    return {};
  }
}

function photoFor(
  manifest: Record<string, PhotoManifestEntry>,
  exerciseTemplateId: string
): { frame0: string; frame1: string } | null {
  const entry = manifest[exerciseTemplateId];
  if (!entry?.matched) return null;
  return {
    frame0: `/hevy-photos/${exerciseTemplateId}/0.jpg`,
    frame1: `/hevy-photos/${exerciseTemplateId}/1.jpg`,
  };
}

export default async function LiftsPage() {
  const athlete = await requireAthlete();
  if (!athlete) redirect("/login");

  const hevyAccount = await db.hevyAccount.findUnique({ where: { athleteId: athlete.id } });

  if (!hevyAccount) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <div className="gradient-accent flex h-14 w-14 items-center justify-center rounded-2xl text-accent-foreground shadow-card">
          <Dumbbell className="h-7 w-7" strokeWidth={2.5} />
        </div>
        <h1 className="mt-5 text-xl font-bold tracking-tight">Hevy isn&apos;t connected</h1>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Connect Hevy in Settings to pull in your strength training workouts and routines.
        </p>
        <Link
          href="/settings"
          className="mt-6 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-card transition-opacity hover:opacity-90"
        >
          Go to Settings
        </Link>
      </main>
    );
  }

  const [allWorkouts, recentWorkouts, templates] = await Promise.all([
    db.hevyWorkout.findMany({ where: { athleteId: athlete.id } }),
    db.hevyWorkout.findMany({
      where: { athleteId: athlete.id },
      orderBy: { startTime: "desc" },
      take: RECENT_WORKOUTS,
    }),
    db.hevyExerciseTemplate.findMany({ where: { athleteId: athlete.id } }),
  ]);

  if (allWorkouts.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <div className="gradient-accent flex h-14 w-14 items-center justify-center rounded-2xl text-accent-foreground shadow-card">
          <Dumbbell className="h-7 w-7" strokeWidth={2.5} />
        </div>
        <h1 className="mt-5 text-xl font-bold tracking-tight">No workouts synced yet</h1>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Hit &quot;Sync now&quot; in Settings to pull in your Hevy workout history.
        </p>
      </main>
    );
  }

  const manifest = loadPhotoManifest();
  const stats = liftStatTiles(allWorkouts);
  const heatmapDays = consistencyHeatmap(allWorkouts, 52);
  const mainLifts = topLifts(allWorkouts, templates, 6);
  const muscleGroups = muscleBalance(allWorkouts, templates, 8);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="font-display text-3xl font-semibold italic tracking-tight">Lifts</h1>
        <p className="font-mono text-xs tabular-nums text-muted">
          {stats.workoutsLast30Days} in the last 30 days · {stats.workoutsThisYear} this year
        </p>
      </div>

      {/* Main lifts: best set, best estimated 1RM, and the trend, in one card each */}
      {mainLifts.length > 0 ? (
        <section aria-labelledby="main-lifts" className="mt-6">
          <h2 id="main-lifts" className="text-sm font-semibold text-muted">
            Main lifts
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mainLifts.map((lift) => {
              const pr = personalRecord(allWorkouts, lift.exerciseTemplateId, lift.title);
              const series = oneRepMaxSeries(allWorkouts, lift.exerciseTemplateId).map((p) => ({
                date: formatDate(p.date),
                oneRm: Math.round(kgToLb(p.oneRm) * 100) / 100,
              }));
              return (
                <div key={lift.exerciseTemplateId} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                  <div className="flex items-center gap-3">
                    <HevyExercisePhoto
                      title={lift.title}
                      photo={photoFor(manifest, lift.exerciseTemplateId)}
                      className="h-12 w-12 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{lift.title}</p>
                      <p className="font-mono text-xs tabular-nums text-muted">
                        {pr.heaviestSet
                          ? `Best set ${kgToLb(pr.heaviestSet.weightKg).toFixed(2)} × ${pr.heaviestSet.reps}`
                          : "No sets yet"}
                      </p>
                    </div>
                    {pr.bestOneRm ? (
                      <div className="ml-auto shrink-0 text-right">
                        <p className="font-mono text-lg font-bold tabular-nums leading-none">
                          {kgToLb(pr.bestOneRm.oneRm).toFixed(2)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">e1RM lb</p>
                      </div>
                    ) : null}
                  </div>
                  {series.length >= 2 ? (
                    <HevyOneRmChart points={series} />
                  ) : (
                    <p className="mt-4 text-center text-xs text-muted">Log it a few more times to see a trend.</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Recent workouts */}
      <section aria-labelledby="recent-workouts" className="mt-8">
        <h2 id="recent-workouts" className="text-sm font-semibold text-muted">
          Recent workouts
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {recentWorkouts.map((workout) => (
            <li key={workout.id}>
              <HevyWorkoutListItem workout={workout} />
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Consistency heatmap */}
        <section className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-card">
          <h2 className="text-sm font-semibold text-muted">Consistency</h2>
          <p className="mt-1 text-xs text-muted">Last 52 weeks, shaded by minutes trained.</p>
          <div className="mt-4 overflow-x-auto">
            <HevyHeatmap days={heatmapDays} />
          </div>
        </section>

        {/* Muscle balance */}
        {muscleGroups.length > 0 ? (
          <section className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-card">
            <h2 className="text-sm font-semibold text-muted">Working sets by muscle</h2>
            <p className="mt-1 text-xs text-muted">Last 8 weeks.</p>
            <div className="mt-4">
              <HevyMuscleBars data={muscleGroups} />
            </div>
          </section>
        ) : null}
      </div>

      <p className="mt-8 text-center text-xs text-muted">
        {hevyAccount.lastSyncedAt ? `Last synced ${formatDateTime(hevyAccount.lastSyncedAt)}` : null}
      </p>
    </main>
  );
}

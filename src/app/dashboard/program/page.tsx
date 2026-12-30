import { redirect } from "next/navigation";
import { requireAthlete } from "@/lib/auth";
import { db } from "@/lib/db";
import { BRIEFINGS, type Briefing } from "@/lib/briefings";
import { completedSessions, sessionKey } from "@/lib/sessions";
import { buildSessionReports, type SessionReport as Report } from "@/lib/sessionReport";
import {
  PROGRAM_DAYS,
  PROGRAM_NAME,
  PROGRAM_START,
  PROGRAM_WEEKS,
  ROUTINE_PREFIX,
  cueFor,
  dayDate,
  exercisesFor,
  minutesLabel,
  rampLabel,
  restLabel,
  schemeLabel,
  supersetPosition,
  weekForDate,
  type DayKey,
  type ProgramDay,
} from "@/lib/program";
import { CalendarDays, CircleCheck } from "lucide-react";
import SessionReport, { DoneCell, LOGGED_DONE_CELL_CLASS, LOGGED_ROW_CLASS } from "./SessionReport";
import WeekTabs from "./WeekTabs";
import { TIER_LABEL, TIER_STYLE } from "./tiers";

// The current 6-week block, rendered from src/lib/program.ts — the same
// definition scripts/push-program.ts pushes to Hevy.

const WEEK_STRIP: { day: DayKey; text: string; effort: "Easy" | "Medium" | "Hard" }[] = [
  { day: "Mon", text: "Easy run", effort: "Easy" },
  { day: "Tue", text: "Afterburn: pool, bench, bench pull", effort: "Medium" },
  { day: "Wed", text: "Main perg", effort: "Hard" },
  { day: "Thu", text: "Gym: deadlift, split squat, shoulder prehab", effort: "Medium" },
  { day: "Fri", text: "Easy perg", effort: "Easy" },
  { day: "Sat", text: "Team: endurance circuit, pool", effort: "Hard" },
  { day: "Sun", text: "Gym: heavy bench, weighted pull-up", effort: "Medium" },
];
const EFFORT_STYLE = { Easy: "text-good", Medium: "text-muted", Hard: "text-warn" };

function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function DayCard({
  day,
  week,
  today,
  done,
  report,
  briefing,
}: {
  day: ProgramDay;
  week: number;
  today: string;
  done: boolean;
  report?: Report;
  briefing?: Briefing;
}) {
  const date = dayDate(week, day);
  const isToday = date === today;
  const exercises = exercisesFor(day, week);
  // Line each planned row up with its logged result by Hevy title (ExerciseResult.hevyTitle).
  const pending = new Map((report?.results ?? []).map((r) => [r.hevyTitle, r]));
  const resultFor = exercises.map((ex) => {
    const r = pending.get(ex.hevyTitle);
    pending.delete(ex.hevyTitle);
    return r;
  });
  const loose = [...pending.values()];
  // Logged cards keep coaching text behind the "Show cues" toggle; planned-only cards show it.
  const hideCue = report ? "hidden group-has-[.cue-toggle:checked]/card:block" : "";
  return (
    <article
      className={`group/card overflow-hidden rounded-2xl border bg-surface shadow-card ${isToday ? "border-accent" : "border-line"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line px-5 py-3.5">
        <div>
          <p className="font-mono text-xs uppercase tracking-wide text-muted">
            {day.key} · {shortDate(date)}
            {isToday ? <span className="ml-2 font-semibold text-accent">Today</span> : null}
          </p>
          <h3 className="mt-0.5 text-lg font-semibold">
            {done ? (
              <CircleCheck
                className="mr-1.5 inline-block h-5 w-5 align-[-3px] text-good"
                strokeWidth={2.5}
                aria-label="Session done"
              />
            ) : null}
            {day.title}
          </h3>
        </div>
        <div className="flex items-center gap-3">
          {report ? (
            // No-JS toggle: the checkbox state drives every `group-has-[.cue-toggle:checked]/card:` rule below.
            <label className="relative cursor-pointer select-none rounded-full border border-line px-2.5 py-0.5 font-sans text-[11px] font-semibold text-muted hover:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent">
              <input type="checkbox" className="cue-toggle sr-only" />
              <span className="group-has-[.cue-toggle:checked]/card:hidden">Show cues</span>
              <span className="hidden group-has-[.cue-toggle:checked]/card:inline">Hide cues</span>
            </label>
          ) : null}
          <p className="font-mono text-xs text-muted">{minutesLabel(day, week)}</p>
        </div>
      </div>

      <p
        className={`border-b border-line px-5 py-2.5 text-sm text-muted ${
          report ? "hidden group-has-[.cue-toggle:checked]/card:block" : ""
        }`}
      >
        {day.note(week)}
      </p>

      {report ? (
        <div
          aria-hidden
          className="hidden grid-cols-[56px_minmax(0,1.3fr)_136px_minmax(0,1fr)] gap-x-3 border-b border-line bg-surface-2 px-5 py-1.5 font-mono text-[11px] uppercase tracking-wide text-muted sm:grid"
        >
          <span className="col-start-2">Exercise</span>
          <span className="text-right">Planned</span>
          <span className="sm:pl-4">Done</span>
        </div>
      ) : null}
      <ul>
        {exercises.map((ex, i, list) => {
          const rx = ex.rx(week);
          const pos = ex.superset ? supersetPosition(list, i) : null;
          const ramp = ex.ramp?.(week);
          const rest = restLabel(ex.restSeconds);
          const result = resultFor[i];
          return (
            <li
              key={`${ex.name}-${i}`}
              className={
                report
                  ? LOGGED_ROW_CLASS
                  : "grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 gap-y-1 border-b border-line px-5 py-3 last:border-b-0 sm:grid-cols-[64px_minmax(0,1fr)_auto]"
              }
              data-exercise={report ? ex.hevyTitle : undefined}
            >
              <span
                className={`mt-0.5 inline-flex h-fit w-14 justify-center rounded px-1 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${TIER_STYLE[ex.tier]}`}
              >
                {TIER_LABEL[ex.tier]}
              </span>
              <div className="min-w-0">
                <p className="font-semibold">
                  {ex.name}
                  {pos ? (
                    <span className="ml-2 whitespace-nowrap rounded bg-surface-2 px-1.5 py-0.5 align-middle font-mono text-[11px] font-semibold text-muted">
                      Superset {pos}
                    </span>
                  ) : null}
                </p>
                <p className={`mt-0.5 max-w-prose text-[13px] leading-snug text-muted ${hideCue}`}>{cueFor(ex, week)}</p>
                {ex.primer?.length ? (
                  <p className={`mt-1 font-mono text-xs text-muted ${hideCue}`}>
                    Before this: {ex.primer.map((p) => `${p.name} ${p.rx(week).repsLabel}`).join(" · ")}
                  </p>
                ) : null}
                {ramp ? <p className={`mt-1 font-mono text-xs text-muted ${hideCue}`}>Ramp: {rampLabel(ramp)}</p> : null}
              </div>
              <div
                data-cell="planned"
                className={`col-start-2 font-mono tabular-nums sm:col-start-3 sm:text-right ${
                  // Logged cards on mobile: scheme, load and rest on one line to keep the row short.
                  report ? "flex flex-wrap items-baseline gap-x-2 sm:block" : ""
                }`}
              >
                <p className="whitespace-nowrap text-[15px] font-medium">{schemeLabel(rx)}</p>
                {rx.loadLabel ? <p className="whitespace-nowrap text-xs text-muted">{rx.loadLabel}</p> : null}
                {rest ? <p className="whitespace-nowrap text-xs text-muted">rest {rest}</p> : null}
              </div>
              {report ? (
                <div data-cell="done" className={LOGGED_DONE_CELL_CLASS}>
                  {result ? <DoneCell r={result} /> : <span className="text-xs text-muted">Not logged</span>}
                  {result?.notes ? (
                    <p className="mt-1 max-w-prose text-[13px] italic text-muted">&ldquo;{result.notes}&rdquo;</p>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {report ? <SessionReport report={report} briefing={briefing} loose={loose} /> : null}
    </article>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-card">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function ProgramPage() {
  const athlete = await requireAthlete();
  if (!athlete) redirect("/login");

  const today = new Date().toISOString().slice(0, 10);
  const weekNow = weekForDate(today);
  const currentWeek = weekNow >= 1 && weekNow <= PROGRAM_WEEKS ? weekNow : null;
  const initialTab = currentWeek ? currentWeek - 1 : weekNow > PROGRAM_WEEKS ? PROGRAM_WEEKS - 1 : 0;

  // A session is done once a workout titled after its routine is logged in Hevy.
  const [logged, routines, templates] = await Promise.all([
    db.hevyWorkout.findMany({
      where: { athleteId: athlete.id, title: { startsWith: `${ROUTINE_PREFIX} ` } },
      select: { title: true, startTime: true, endTime: true, exercises: true },
    }),
    db.hevyRoutine.findMany({
      where: { athleteId: athlete.id, title: { startsWith: `${ROUTINE_PREFIX} ` } },
      select: { title: true, exercises: true },
    }),
    db.hevyExerciseTemplate.findMany({
      where: { athleteId: athlete.id },
      select: { title: true, primaryMuscleGroup: true },
    }),
  ]);
  const done = completedSessions(logged);
  const reports = buildSessionReports({ workouts: logged, routines, templates });

  const weeks = Array.from({ length: PROGRAM_WEEKS }, (_, i) => i + 1);
  const panels = weeks.map((week) => (
    <div key={week} className="flex flex-col gap-4">
      {PROGRAM_DAYS.map((day) => {
        const key = sessionKey(week, day.key);
        return <DayCard key={day.key} day={day} week={week} today={today} done={done.has(key)} report={reports.get(key)} briefing={BRIEFINGS[key]} />;
      })}
    </div>
  ));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      {/* Hero */}
      <div className="gradient-accent relative overflow-hidden rounded-3xl p-6 text-accent-foreground shadow-card sm:p-8">
        <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide opacity-80">
          <CalendarDays className="h-4 w-4" strokeWidth={2.5} /> {PROGRAM_WEEKS}-week block · Jan 4 – Feb 14, 2027
        </p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{PROGRAM_NAME}</h1>
        <p className="mt-2 max-w-2xl text-sm opacity-90">
          Lifting that fits around the boat: three gym mornings, two pergs, one run and team practice. Hard days are
          Wednesday and Saturday, and every other day is set up to leave you fresh for them.
        </p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs opacity-90">
          <span>{currentWeek
            ? `Week ${currentWeek} of ${PROGRAM_WEEKS}`
            : weekNow === 0
              ? `Starts Mon, ${shortDate(PROGRAM_START)}`
              : "Block complete"}</span>
          <span>Weeks 1–2 ease in</span>
        </div>
      </div>

      {/* Week strip */}
      <section className="flex flex-col gap-2.5">
        <h2 className="text-sm font-semibold text-muted">Every week looks like this</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
          {WEEK_STRIP.map((d) => (
            <div key={d.day} className="min-w-0 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
              <p className="font-mono text-xs font-semibold">{d.day.toUpperCase()}</p>
              <p className="mt-1 text-[13px] leading-snug">{d.text}</p>
              <p className={`mt-1.5 font-mono text-[11px] ${EFFORT_STYLE[d.effort]}`}>{d.effort}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Weeks */}
      <WeekTabs
        labels={weeks.map((w) => `Week ${w}`)}
        panels={panels}
        initial={initialTab}
        currentWeek={currentWeek}
      />

      {/* Rules */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="How weights move">
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
            <li>
              <b>Main lifts follow GZCLP.</b> Hit every rep and the weight goes up next week: +5 lb on bench, bench pull
              and split squat, +10 lb on the deadlift, +2.5 lb on weighted pull-ups.
            </li>
            <li>
              <b>Miss a rep and the weight stays</b>, with the next set scheme. T1 goes 5 × 3 → 6 × 2 → 10 × 1. T2 goes
              3 × 10 → 3 × 8 → 3 × 6. The loads shown for later weeks assume no misses, so expect a scheme change or two
              by week 4 or 5.
            </li>
            <li>
              <b>Accessories:</b> when every set reaches the top of the range, take the smallest jump available.
            </li>
          </ul>
        </Panel>

        <Panel title="When you're tired or sore">
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
            <li>
              <b>Feeling cooked:</b> drop Friday&apos;s perg first, then Sunday&apos;s accessories. Keep the bench and
              pull-ups.
            </li>
            <li>
              <b>Legs:</b> heavy lower body stays on Thursday. Don&apos;t move it next to Wednesday&apos;s perg or
              Saturday&apos;s practice.
            </li>
            <li>
              <b>Pain:</b> up to 3/10 is fine if it&apos;s back to normal by the next morning. If it&apos;s worse, drop
              that exercise one weight step for a week.
            </li>
          </ul>
        </Panel>
      </div>

      <Panel title="Sources">
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          {[
            ["GZCLP rules (The Fitness Wiki)", "https://thefitness.wiki/routines/gzclp/"],
            ["4 × 4 min intervals and VO2max (Helgerud et al., 2007)", "https://pubmed.ncbi.nlm.nih.gov/17414804/"],
            ["Strength and endurance training together: keep them in separate sessions (Petré et al., 2021)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8053170"],
          ].map(([label, href]) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer" className="text-accent2 underline-offset-2 hover:underline">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </Panel>
    </main>
  );
}

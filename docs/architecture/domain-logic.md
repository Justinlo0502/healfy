# Domain logic: the `src/lib` processing layer

Between the database and the pages sits a layer of mostly pure functions in [src/lib](../../src/lib). They take Prisma rows (or the JSON inside them) and return the shapes the UI renders. Only the four sync modules, `auth.ts` and `data-tools.ts` touch the database; everything else is arithmetic over arguments, which is why [program.ts](../../src/lib/program.ts) can be imported by standalone scripts with no database or framework. Colour legend: see the [README](./README.md#legend).

## Module dependency graph

Arrows point from importer to imported; labels are the imported symbols. `format`, `insights`, `program`, `briefings`, `programLog` and `crypto` are leaves with no `src/lib` imports.

```mermaid
flowchart TD
  subgraph LEAVES["Leaves, no lib imports"]
    FORMAT["format.ts<br/>kgToLb, formatPace"]
    INSIGHTS["insights.ts<br/>zones, TRIMP, ACWR"]
    PROGRAM["program.ts<br/>PROGRAM_DAYS, ladders"]
    BRIEF["briefings.ts<br/>BRIEFINGS"]
    PLOG["programLog.ts<br/>PROGRAM_LOG"]
    CRYPTO["crypto.ts<br/>encrypt, decrypt"]
  end

  DB[("db.ts<br/>PrismaClient + PrismaPg")]

  subgraph SYNC["Sync modules"]
    STRAVA["strava.ts"]
    GARMIN["garmin.ts"]
    HEVY["hevy.ts<br/>types + sync + push"]
    RENPHO["renpho.ts"]
  end

  subgraph DERIVE["Derivation layer"]
    HI["hevyInsights.ts<br/>epley1RM, topLifts"]
    SESS["sessions.ts<br/>sessionOf, sessionKey"]
    SR["sessionReport.ts<br/>buildSessionReports"]
    PROG["progress.ts<br/>liftProgress"]
    NARR["narrative.ts<br/>explainActivity"]
    DT["data-tools.ts<br/>executeTool"]
  end

  AUTH["auth.ts<br/>requireAthlete, createSession"]

  STRAVA -->|"db"| DB
  GARMIN -->|"db"| DB
  HEVY -->|"db"| DB
  RENPHO -->|"db"| DB
  AUTH -->|"db"| DB
  DT -->|"db"| DB
  STRAVA -->|"trainingLoadForActivity, hrDriftPct"| INSIGHTS
  GARMIN -->|"same four functions"| INSIGHTS
  GARMIN -->|"encrypt, decrypt"| CRYPTO
  DT -->|"acwr, timeInHrZones"| INSIGHTS
  NARR -->|"zoneForHr, gradeAdjustedPace"| INSIGHTS
  NARR -->|"formatPace"| FORMAT
  HI -.->|"types only"| HEVY
  SESS -->|"PROGRAM_WEEKS, ROUTINE_PREFIX, weekForDate"| PROGRAM
  SR -->|"epley1RM"| HI
  SR -->|"sessionOf, sessionKey"| SESS
  SR -->|"PROGRAM_DAYS"| PROGRAM
  SR -->|"kgToLb"| FORMAT
  PROG -->|"epley1RM"| HI
  PROG -->|"PROGRAM_DAYS, PROGRAM_WEEKS"| PROGRAM
  PROG -->|"kgToLb"| FORMAT

  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  class FORMAT,INSIGHTS,PROGRAM,BRIEF,PLOG,CRYPTO,STRAVA,GARMIN,HEVY,RENPHO,HI,SESS,SR,PROG,NARR,DT,AUTH internal
  class DB store
```

Not drawn: `archive/comebackBriefings.ts` and `archive/comebackLog.ts` (the previous Comeback block, type-importing `briefings` and `programLog`).

Who consumes the layer (verified by import):

| Consumer | Uses |
|---|---|
| `app/dashboard/page.tsx` (Today) | `auth`, `db`, `insights.acwr`, `program`, `sessions`, `format` |
| `app/dashboard/program/page.tsx` | `db`, `sessionReport.buildSessionReports`, `briefings.BRIEFINGS`, `sessions.completedSessions` |
| `app/dashboard/progress/page.tsx` | `db`, `progress.liftProgress`, `programLog.PROGRAM_LOG`, `program` |
| `app/dashboard/lifts/page.tsx` | `db`, `hevyInsights`, `format` |
| `app/dashboard/runs/[id]` | `db`, `narrative.explainActivity`, `insights`, `format` |
| `mcp-server/index.ts` | `db`, `data-tools.executeTool`, `garmin` |
| `scripts/healfy-update.ts` | `db`, `hevy.syncHevyForAthlete`, `progress`, `sessionReport`, `program`, `briefings` |

## From raw Hevy JSON to what the pages show

The strength path is the most elaborate transformation in the system, and it all happens at **read time** from the stored JSON rather than at sync time.

```mermaid
flowchart LR
  subgraph STORED["Postgres rows"]
    W[("HevyWorkout<br/>title, startTime<br/>exercises Json")]
    RT[("HevyRoutine<br/>title, exercises Json")]
    TPL[("HevyExerciseTemplate<br/>primaryMuscleGroup")]
  end

  subgraph STATIC["Static program data"]
    PD["program.ts<br/>PROGRAM_DAYS<br/>rx(week) ladders"]
    BR["briefings.ts<br/>BRIEFINGS W1-Mon ..."]
    PL["programLog.ts<br/>PROGRAM_LOG"]
  end

  SO["sessions.ts sessionOf()<br/>regex RU Wn Day on title"]
  AN["sessionReport.ts analyse()<br/>planned vs logged per exercise"]
  BSR["sessionReport.ts<br/>buildSessionReports()"]
  EP["hevyInsights.ts<br/>epley1RM(kg, reps)"]
  LP["progress.ts<br/>liftProgress()"]
  HI2["hevyInsights.ts<br/>topLifts, oneRepMaxSeries<br/>muscleBalance, heatmap"]

  P1["/dashboard/program<br/>planned vs done cards"]
  P2["/dashboard/progress<br/>expected vs actual 1RM"]
  P3["/dashboard/lifts<br/>tiles, PRs, heatmap"]
  SK["scripts/healfy-update.ts<br/>report for Claude"]

  W -->|"title parse"| SO
  SO -->|"SessionRef week, day"| BSR
  RT -->|"frozen plan as of the day"| BSR
  TPL -->|"muscle lookup for swaps"| BSR
  PD -->|"ProgramExercise rx"| AN
  BSR --> AN
  AN -->|"topE1RM"| EP
  BSR -->|"SessionReport map"| P1
  BR -->|"verdict, summary"| P1
  W -->|"top non-warmup set per week"| LP
  PD -->|"rx and TRACKED_LIFTS"| LP
  EP --> LP
  LP -->|"LiftProgress rows"| P2
  PL --> P2
  W --> HI2
  TPL --> HI2
  HI2 --> P3
  BSR --> SK
  LP --> SK

  classDef internal fill:#dbeafe,stroke:#2563eb,color:#000
  classDef store fill:#dcfce7,stroke:#16a34a,color:#000
  classDef client fill:#f3f4f6,stroke:#6b7280,color:#000
  classDef agent fill:#ede9fe,stroke:#7c3aed,color:#000
  class W,RT,TPL store
  class PD,BR,PL,SO,AN,BSR,EP,LP,HI2 internal
  class P1,P2,P3 client
  class SK agent
```

How it works:

1. **Session identification.** `sessionOf(title, startTime)` in [sessions.ts](../../src/lib/sessions.ts) matches workout titles against `^RU W(\d+) (Mon|Wed|Fri|Sun)` (`RU` is `ROUTINE_PREFIX`). Thursday home sessions match `^RU Thu` and derive the week from the date with `weekForDate`. The title convention is the join key between Hevy and the program: `push-program.ts` writes routines with titles built by `hevyRoutineTitle(week, day)`, the athlete starts that routine in Hevy, and the resulting workout inherits the title. `sessionKey` makes `W<week>-<Day>` strings used for `BRIEFINGS` lookup and completion check marks.
2. **Planned vs done.** `buildSessionReports` sorts workouts by start time, keys them by session (the latest workout wins), finds the matching `HevyRoutine` row by title and treats it as "the plan as it stood on the day". This is subtle and deliberate: the push script never updates routines for sessions already past, so the DB copy is frozen even if `program.ts` is later revised. If no routine row exists it falls back to the current program.
3. **Grading.** `analyse()` compares working sets (non-warmup, with reps, duration or distance) against the planned sets and assigns a status: `not-done` (no sets), `short` (fewer sets, or any rep or load below plan, load tolerance 0.5 lb), `exceeded` (any set more than 0.5 lb above plan) or `hit`. An exercise whose rep label ends in `+` is an AMRAP and `amrapReps` is the last set's reps.
4. **Substitutions.** Dropped (planned, no sets) and added (logged, unplanned) moves are paired by `primaryMuscleGroup` from `HevyExerciseTemplate`; leftovers are `extras`.
5. **Strength estimate.** `epley1RM(weightKg, reps) = weightKg * (1 + reps / 30)`. Sets above 10 reps are excluded as unreliable for estimating a max (`reps <= 10` in both `analyse` and `sessionTopSet`).
6. **Progress curve.** `liftProgress` in [progress.ts](../../src/lib/progress.ts) tracks four lifts (`TRACKED_LIFTS`: bench, squat, deadlift, weighted pull-up). For each week 1 to 7 it computes an **expected 1RM** from a frozen baseline plan (`baselineLb[week]` at `baselineReps`, Nov 15 plan) and an **actual 1RM** from the best non-warmup set logged for that session. `delta = actual - expected`; `onPaceFor = endExpected + delta of the latest compared week`. The baseline is intentionally never revised, so it measures the athlete against the original plan, while `program.ts` loads change.
7. **Briefings** are not computed. `BRIEFINGS` is hand-maintained TypeScript written by the `healfy-update` skill (see [agent-integration.md](./agent-integration.md)).

## `insights.ts`: the cardio math

[src/lib/insights.ts](../../src/lib/insights.ts) has no imports and does no I/O. Strava and Garmin sync call it once per activity and the results are stored on `Activity`; the runs pages and MCP tools call it again for display.

| Function | Formula as coded |
|---|---|
| `hrZoneBoundaries(lthr)` | Friel 5 zones off lactate-threshold HR. Z1 up to `round(0.85*lthr)`, Z2 to 0.89, Z3 to 0.94, Z4 to 0.99, Z5 above. Each zone starts at previous upper bound plus 1. |
| `zoneForHr(hr, lthr)` | First zone whose range contains `hr`, default Z1. |
| `timeInHrZones(stream, lthr)` | Sum `dt = time[i] - time[i-1]` into the zone of `heartrate[i]`; skips `dt <= 0`. Returns seconds per zone. |
| `trainingLoadForActivity(avgHR, movingTimeSec, athlete)` | Banister TRIMP when `maxHR` and `restingHR` are set: `frac = clamp((avgHR - restingHR) / (maxHR - restingHR), 0, 1)`, `weight = 0.64 * exp(1.92 * frac)`, `load = round(durationMin * frac * weight)`. Uses the male-typical constants and documents that the value is meant as a relative trend. Fallback with no max or resting HR: `round(durationMin)`. |
| `acwr(loads, asOf)` | `acute = sum(load over last 7 days) / 7`, `chronic = sum(last 28 days) / 28`, `ratio = acute / chronic` (null if chronic is 0). Status: below 0.8 `low`, up to 1.3 `optimal`, up to 1.5 `high`, above `danger`. A null ratio is treated as `optimal`. Note the chronic window includes the acute week (a "coupled" ACWR). |
| `aerobicEfficiency(avgHR, distanceM, movingSec)` | `distanceMeters / (avgHR * minutes)`, rounded to 2 dp: metres per beat-minute. Meaningful only when compared across easy runs (`isEasyEffort` is zone 1 or 2). |
| `hrDriftPct(stream)` | Split the stream at the midpoint index. `ratio = mean velocity / mean HR` for each half (zeros excluded). `drift = (firstRatio - secondRatio) / firstRatio * 100`, 1 dp. Positive means more heartbeats per unit speed late in the run. Needs 10 or more points, else null. |
| `downsampleStream(stream, 500)` | Keep every `ceil(len/500)`-th sample on all parallel arrays. |
| `gradeAdjustedPaceSecPerKm(stream)` | Minetti 2002 cost-of-running polynomial `155.4i^5 - 30.4i^4 - 43.3i^3 + 46.3i^2 + 19.5i + 3.6` (grade `i` clamped to plus or minus 0.45). Each segment's distance is scaled by `cost(grade) / cost(0)`; result is moving time divided by adjusted km. |
| `isZoneRelevantType(type)` | Run, Trail Run, Treadmill Run, Ride, Swim, Perging. Other activity types skip zone breakdowns because HR is not driven by the athlete's own exertion there. |

`narrative.ts` (`explainActivity`) composes these into a deterministic plain-English run explanation; a comment in the file records that it is "no-AI-call", a leftover from the era when the AI coach existed.

## `program.ts`: the single source of truth for the block

[src/lib/program.ts](../../src/lib/program.ts) defines the current block ("Regressive Underload", starts 2026-11-16, 7 weeks, week 7 is the test week, routine prefix `RU`, Hevy folder `Regressive Underload`). It is dependency-free so `scripts/push-program.ts` can import it with a plain relative path, and the program page renders the same data.

Structure:

- **Days.** `DayKey` is Mon, Wed, Thu, Fri, Sun. `PROGRAM_DAYS` is an array of `ProgramDay`, each with `ProgramExercise` entries (name, `hevyTitle` that must match a Hevy template, `tier` T1/T2/T3/ELBOW/CORE/MOBILITY, `restSeconds`, `rx(week)` function, `cue`, optional `ramp`, `primer`, `superset`, `weeks`).
- **Ladders.** Per-lift arrays of `Step = [sets, reps, lb]` indexed by week 1 to 7: `BENCH_VOLUME` (Monday, 4 to 5 x 8), `PAUSED_BENCH` (Wednesday, 4 x 5), `BENCH_HEAVY` (Friday, 5 x 5+, last set AMRAP), `SQUAT` (Wednesday, 5 x 5), `DEADLIFT_VOLUME` and `DEADLIFT_HEAVY`, `PULLUP_HEAVY` (added load), and `PULLUP_VOLUME` (`{total, size, sets}` rep-total targets for the bodyweight pull-up test). The doc comments on each ladder record the logged sessions that justified the current values and the rule used (for example "+5 lb after a week where every set hit 8, otherwise repeat"). Future-week values are projections that the update workflow resets from the last log.
- **Helpers.** `exercisesFor(day, week)` filters week-limited exercises, `warmupSets` builds ramps, `dayDate(week, day)` and `weekForDate(iso)` convert between calendar and block week, `hevyRoutineTitle(week, day)` builds the title that `sessions.ts` later parses, `schemeLabel` and `cueFor` format text, and `CUSTOM_HEVY_EXERCISES` lists templates that `push-program.ts` must create first.
- **Companions.** [briefings.ts](../../src/lib/briefings.ts) (`BRIEFINGS`, keyed `W<week>-<Day>` with `date`, `verdict`, `summary`, `highlights`) and [programLog.ts](../../src/lib/programLog.ts) (`PROGRAM_LOG`, a changelog of program revisions) are plain TypeScript data edited by the skill. They are source files, so changes ship through git and a Vercel deploy, not the database.

Design note: keeping the program and briefings as code (not rows) gives type checking (`tsc --noEmit` is part of the skill) and a git history of every training decision, at the cost of needing a deploy to publish a change. Because the pages read these files at build time, a revision reaches the deployed site only after it is committed and redeployed. The skill itself contains no git step, so whether that is done by hand is UNCLEAR from the repo (the history does show commits such as "Brief W2 Wed/Fri and set week 3+ loads").

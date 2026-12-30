---
name: healfy-update
description: Post-workout update for the current lifting block (Paddling Season, Jan 4 – Feb 14, 2027). Use when the user's message starts with "update:" (or says "healfy update"). Syncs Hevy, briefs every newly logged session, revises the remaining weeks' loads and exercises from the logged weights, comments and swaps, refreshes expected-vs-actual 1RM and PR outlook, and pushes the changes to Hevy. Done sessions get a check mark on /dashboard/program automatically.
allowed-tools: Bash(npx tsx scripts/healfy-update.ts*) Bash(npx tsx scripts/routine-cleanup.ts*) Bash(npx tsx scripts/push-program.ts*) Bash(npx tsc --noEmit*)
---

# healfy update

Trigger: the user writes `update:` (anything after the colon is extra context, e.g. "update: back felt tight on squats").
This is the explicit go-ahead to revise the program and push it to Hevy. Do not ask for approval again for changes the rules below
produce; do ask when a rule says to.

Everything is derived from real Hevy logs. Never invent sets, notes, or numbers (see the no-fake-data memory). If the report says
something was not logged, say it was not logged.

## 1. Run the analysis

```
npx tsx scripts/healfy-update.ts
```

It syncs Hevy, then prints, for every logged session that has no briefing yet: each exercise's plan vs what was done, AMRAP reps,
e1RM, the user's own exercise notes, and swaps. It also prints the substitution history, proposed next loads, and expected-vs-actual
1RM with a PR outlook. Flags: `--no-sync`, `--all` (re-brief everything), `--json`.

- A session's plan is the Hevy routine as it stood that day, not today's `src/lib/program.ts`, so past statuses stay honest even
  after the program was revised.
- If the sync line says FAILED, tell the user and carry on with what is stored.
- If "Sessions to brief" is empty and nothing else changed, say there is nothing new and stop. Do not re-edit files.

The user's session context also counts: read the notes (`NOTE:`), and anything they typed after `update:`.

## 2. Brief each past workout

For every session listed, add an entry to `BRIEFINGS` in `src/lib/briefings.ts`, keyed `W<week>-<Day>` (e.g. `"W3-Mon"`). Shape:
`{ date, verdict, summary, highlights[] }`. Write the existing entries' style: plain sentences, concrete numbers, no filler.

- `verdict`: `ahead` (main lifts beat the plan), `on-plan`, `mixed` (some lifts beat it, some missed), `behind` (main lifts missed or
  most of the session not done).
- `summary`: one or two sentences on how the session went, including duration if it matters (the cap is 75 min).
- `highlights`: one bullet per notable lift. Cover sets vs prescription, AMRAP result, e1RM vs the expected curve for tracked lifts,
  what the user's notes said and what it implies, anything dropped or swapped, and what changes next.
- Keep a bullet for every main lift (T1/T2). Accessories only when they moved, were missed, or were swapped.

Keys already in `BRIEFINGS` are never re-written unless the user asks (`--all`).

## 3. Update future weights

Use the "Proposed loads" section as the starting point. The rules it encodes (from the Rules panel on `/dashboard/program`):

- Main lifts follow GZCLP. T1 is Sun bench 5×3+, Sun weighted pull-up 5×3+ and Thu deadlift 5×3 (no AMRAP). T2 is Tue bench 3×10,
  Tue bench pull 3×10 and Thu Bulgarian split squat 3×8.
- Every set at target → load lifted + 5 lb (deadlift +10, weighted pull-up +2.5).
- A miss keeps the load and moves to the next stage: T1 5×3 → 6×2 → 10×1, then test a 5RM and restart at 85% of it. T2 3×10 → 3×8 →
  3×6, then restart 3×10 at the last 3×10 load + 15–20 lb. Write the new sets and reps into the ladder, not just the load.
- Deadlift tops out at 285 and never gets an all-out set (head rush at 295 on Dec 11).
- Weeks 1–2 are a ramp-in: accessories stay at 2 sets and every set leaves 2 reps, whatever the log says. There is no test week.
- Runs, pergs and team practice (Mon, Wed, Fri, Sat) are not in Hevy. Change them only when the user says how they went.
- Accessories: every set at the top of the rep range → smallest jump (2 lb under 40 lb, else 5). Otherwise stay and add reps.
- The ladder follows the lifter: the load actually lifted is the new base, and later weeks climb from there.
- A skipped session or skipped exercise never advances the ladder.

Apply by editing `src/lib/program.ts` for sessions still to come only (never touch a past week's numbers):

- Ladder arrays (`BENCH_HEAVY`, `BENCH_VOLUME`, `BENCH_PULL`, `DEADLIFT`, `SPLIT_SQUAT`, `PULLUP_HEAVY`) and
  accessory `weightLb`/`loadLabel` values.
- Rewrite the exercise's `cue` so it states the latest logged result ("You did X on <date>") and the rule for the next jump.
  Replace stale history, do not stack it.
- Respect `weeks: [...]` limits and any injury-substitute moves already in the program. If the script notes an exercise was not
  programmed in an intervening week (for example a back-injury week), progress it conservatively and tell the user what you chose.

Judgement overrides to the script, in the user's favour of safety and their stated constraints (see the training-program-preferences
memory): never start a lift below what they recently logged; keep sessions at 75 min or less (a session that ran long means trimming
accessories, not adding); no supersets on compound lifts; keep the gym on Tue/Thu/Sun with heavy legs on Thursday only; elbow-friendly moves only
(no skull crushers or heavy hammer curls, which have flared the elbow: the user asked for Friday hammer curls, so keep them moderate, 25s for 8–12, and flag grinding sets).
If the user's note mentions pain or a bad day, let that outrank the arithmetic and say so.

## 4. Handle substitutions

The report's "Substitution history" pairs each dropped move with what was logged instead (same primary muscle group).

| Situation | Action |
| --- | --- |
| Accessory (T3/ELBOW) swapped the same way 2+ times, or once with full sets and a note that it was better | Replace it in all remaining weeks of that day: new `name`, `hevyTitle`, tier, rest, rx, cue. Keep superset pairing sensible. |
| Same swap done once, no note, partial sets | Leave the plan, mention it, ask next time if it repeats. |
| Unplanned add-on seen 2+ times | Offer to program it, or drop it from the plan if it eats time. Check the elbow rule first. |
| Planned move dropped 2+ times with no replacement | Propose removing it, or moving it to a day with room. Ask. |
| T1/T2 main lift swapped | Never auto-swap. Ask the user. |

The swapped-in move must exist as a Hevy exercise template ("Hevy exercise exists" in the report). If it says NO, add it to
`CUSTOM_HEVY_EXERCISES` in `program.ts`.

## 5. Progression and expected PR

The last report section comes from `src/lib/progress.ts` (`liftProgress`), the one algorithm for expected vs actual 1RM (Epley,
best set of 10 reps or fewer per session). Do not recompute by hand and do not edit the frozen `baselineLb` arrays there: they are
the original Dec 29 plan of the current block on purpose.

- Report, per tracked lift: latest actual vs expected, the gap, end-of-block pace (`onPaceFor`), and whether that beats the best
  before the block or in it (`PR EXPECTED` or not).
- If a tracked lift's exercise name changes in `program.ts`, update `TRACKED_LIFTS` in `progress.ts` to match.

## 6. Log it

Add an entry at the top of `PROGRAM_LOG` in `src/lib/programLog.ts`: `date` (today), `title` ("After Week N Mon and Wed", plus "Sunday
skipped" if relevant), and one change per bullet, each naming the logged sets it was based on, in the existing style.

## 7. Push to Hevy and verify

1. `npx tsc --noEmit`, fix any errors.
2. `npx tsx scripts/push-program.ts --dry-run`, then the real run. It only updates sessions dated today or later and leaves
   finished ones as logged. On a Hevy 429, resume with `--from-week N` (and `--day Mon` to shrink the job).
3. The check mark needs nothing: `/dashboard/program` shows it on any session with a logged Hevy workout, and a "Planned vs done" report appears under the planned workout. The sets, statuses and time come live from the Hevy log (`src/lib/sessionReport.ts`); your briefing supplies the verdict, summary and highlights.

## 8. Clean up Hevy's routine list

Hevy's public API cannot delete routines (`DELETE /v1/routines/:id` returns 404, confirmed), so never try. Run:

```
npx tsx scripts/routine-cleanup.ts
```

It reads Hevy and lists what the user should delete by hand: routines for past sessions (done or skipped) and stale duplicate copies of
upcoming sessions (an older copy can show out-of-date weights because the push script only updates one). It changes nothing. Never delete
the local `HevyRoutine` rows: the program page and the update report read them as the plan each past session was done against.

Do not re-list a long checklist every time: give the count, name the most recent past sessions to delete, and say the full list comes
from the script. If the user asks you to do the deleting, say it is only possible by hand in the Hevy app or website, and offer to
walk through it in the browser only if they want that.

## 9. Reply to the user

Short and in this order: one line per briefed session (verdict + the single most important fact), what changed in the plan and why
(grouped by lift), substitutions acted on or questions to answer, the PR outlook, how many Hevy routines are ready to delete by hand,
and anything the push did not finish. Do not paste the raw report.

// "Paddling Season": a fixed 6-week block (Jan 4 – Feb 14, 2027), run straight
// after Regressive Underload (Nov 16 – Jan 3).
//
// This file is the single source of truth for the program: the
// /dashboard/program page renders it, and scripts/push-program.ts turns the gym
// days into Hevy routines in the block's Hevy folder. Loads are in pounds (how
// the athlete trains); the Hevy push converts to kg. Kept dependency-free so the
// push script can import it with a plain relative path.
//
// The week, as agreed on Dec 29, 2026 (all mornings):
//  - Mon easy run · Tue Afterburn (pool, bench, bench pull) · Wed main perg (hard)
//  - Thu gym (lower body, shoulder prehab) · Fri easy perg · Sat team (hard)
//  - Sun gym (heavy bench, weighted pull-up, accessories)
// Heavy legs sit on Thursday only, so they never land right before the hard perg
// or the team session. Weeks 1–2 are a ramp-in: 20-minute runs, two sets on the
// accessories, and two reps left on every set.
//
// Lifting follows GZCLP (Cody Lefever) by its own rules:
//  - T1 5×3, T2 3×10. Every rep hit → +5 lb on upper-body lifts, +10 lb on the deadlift.
//  - A miss keeps the weight and moves to the next stage: T1 5×3 → 6×2 → 10×1, T2 3×10 → 3×8 → 3×6.
//  - Two house exceptions: weighted pull-ups move 2.5 lb, and the deadlift has no AMRAP set.
// Starting loads come from the athlete's Hevy logs between Dec 13 and Dec 29, 2026.

export const PROGRAM_NAME = "Paddling Season";
export const PROGRAM_START = "2027-01-04"; // Monday of week 1
export const PROGRAM_WEEKS = 6;
export const HEVY_FOLDER_TITLE = "Paddling Season";
/** Every Hevy routine of this block starts with this; it links logged workouts back to sessions. */
export const ROUTINE_PREFIX = "PS";
/** Weeks 1–2 ease into the new running and paddling volume. */
const RAMP_IN_WEEKS = 2;
const isRampIn = (week: number) => week <= RAMP_IN_WEEKS;

export type Tier = "T1" | "T2" | "T3" | "ELBOW" | "CORE" | "MOBILITY" | "EASY" | "HARD";
export type DayKey = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
/** Only gym days become Hevy routines and get a planned-vs-done report. */
export type DayKind = "gym" | "run" | "perg" | "team";

/** One prescription for one week. `reps` is the per-set target (the bottom of a range). */
export type Prescription = {
  sets: number;
  reps?: number;
  /** Display override for the reps part, e.g. "3+", "6–10", "12 / side". */
  repsLabel?: string;
  /** Display override for the whole scheme, e.g. "30 min" on a run. */
  scheme?: string;
  seconds?: number;
  meters?: number;
  /** Working-set load in lb. Added load for weighted bodyweight moves (0 = bodyweight). Null = not loaded / pick on the day. */
  weightLb: number | null;
  loadLabel: string;
};

export type RampSet = { weightLb: number | null; reps?: number; seconds?: number };

export type ProgramExercise = {
  name: string;
  /** Exact Hevy exercise-template title the push script resolves. Unused on run, perg and team days. */
  hevyTitle: string;
  tier: Tier;
  restSeconds: number;
  rx: (week: number) => Prescription;
  cue: string | ((week: number) => string);
  ramp?: (week: number) => RampSet[];
  /** Prep moves done right before this exercise (e.g. scapular pull-ups before pull-ups). */
  primer?: ProgramExercise[];
  /** Accessories sharing a tag (adjacent in the list) are done as a superset: A1, A2, A1, A2... Never used on the T1 lifts. */
  superset?: string;
  /** Only programmed in these weeks (a one-off make-up or substitute). Omitted = every week. */
  weeks?: number[];
};

export type ProgramDay = {
  key: DayKey;
  kind: DayKind;
  /** Day offset from the Monday of the week. */
  offset: number;
  title: string;
  /** Expected length; null when someone else runs the session. */
  minutes: (week: number) => number | null;
  /** One-line intro shown above the exercises (the warm-up for gym days). */
  note: (week: number) => string;
  /** The warm-up for a given week (rotates; the shoulder pair stays). Empty on run, perg and team days. */
  warmup: (week: number) => ProgramExercise[];
  exercises: ProgramExercise[];
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const BAR = 45;
const r5 = (x: number) => Math.round(x / 5) * 5;
const lb = (v: number) => `${v} lb`;
const belt = (v: number) => (v === 0 ? "BW" : `+${v} lb`);

/** Bar ramp: one set of 10 with the bar, plus one ~70% triple only when the work weight is heavy. */
function barRamp(work: number): RampSet[] {
  const sets: RampSet[] = [{ weightLb: BAR, reps: 10 }];
  const v = r5(work * 0.7);
  if (work >= 155 && v > BAR && v < work) sets.push({ weightLb: v, reps: 3 });
  return sets;
}

/** Deadlift ramp: 135 × 5, then one ~80% double. */
function dlRamp(work: number): RampSet[] {
  const sets: RampSet[] = [{ weightLb: 135, reps: 5 }];
  const v = r5(work * 0.8);
  if (v > 135 && v < work) sets.push({ weightLb: v, reps: 2 });
  return sets;
}

const fixed = (p: Prescription) => () => p;

/** Accessories: 2 sets while easing in, then 3. */
const acc = (week: number) => (isRampIn(week) ? 2 : 3);

// ---------------------------------------------------------------------------
// Ladders: [sets, reps, lb] per week, weeks 1–6. The planned climb assumes every
// set is hit; the update workflow follows the lifter (a miss keeps the weight and
// moves to the next GZCLP stage, a beaten plan rebases from what was lifted).
// ---------------------------------------------------------------------------

type Step = [number, number, number];

/** Sunday bench, T1. Logged 205 × 3 then 195 × 3, 3, 3, 5 (Dec 5), 205 × 2 (Dec 18) and 209 × 2, 2, 2, 3 (Dec 25). Starts at 195, where the last set went to 5. */
const BENCH_HEAVY: Step[] = [[5, 3, 195], [5, 3, 200], [5, 3, 205], [5, 3, 210], [5, 3, 215], [5, 3, 220]];
/** Tuesday bench, T2, after the pool. Logged 175 × 8, 8, 7, 4 (Dec 21) and 176 × 6 × 4 (Dec 29). A new T2 run starts at stage 1, 3 × 10, so the bar is lighter and the reps are higher. */
const BENCH_VOLUME: Step[] = [[3, 10, 155], [3, 10, 160], [3, 10, 165], [3, 10, 170], [3, 10, 175], [3, 10, 180]];
/** Tuesday bench pull, T2. Logged 115 × 8, 10, 12 (Dec 25) and 115 × 10, 135 × 8, 8 (Dec 29). */
const BENCH_PULL: Step[] = [[3, 10, 120], [3, 10, 125], [3, 10, 130], [3, 10, 135], [3, 10, 140], [3, 10, 145]];
/** Thursday deadlift, T1 without the AMRAP. Logged 295 × 3, 3, 2 with a head rush (Dec 11), 255 × 6, 3, 4 (Dec 14) and 225 × 6, 8, 6 (Dec 21). Starts light the morning after the hard perg and tops out at 285, under the weight that brought the head rush. */
const DEADLIFT: Step[] = [[5, 3, 235], [5, 3, 245], [5, 3, 255], [5, 3, 265], [5, 3, 275], [5, 3, 285]];
/** Thursday split squat, T2 at stage 2. Logged 75 × 6, 8, 8 (Dec 16), a set short of 8, so 75 repeats. */
const SPLIT_SQUAT: Step[] = [[3, 8, 75], [3, 8, 80], [3, 8, 85], [3, 8, 90], [3, 8, 95], [3, 8, 100]];
/** Sunday weighted pull-up, T1, added lb. Logged +65 × 3, 3, 3, 3, 4 (Dec 13), every set hit, so +67.5 is next. */
const PULLUP_HEAVY: Step[] = [[5, 3, 67.5], [5, 3, 70], [5, 3, 72.5], [5, 3, 75], [5, 3, 77.5], [5, 3, 80]];

function ladderRx(ladder: Step[], week: number, amrap = false, load: (v: number) => string = lb): Prescription {
  const [sets, reps, weight] = ladder[week - 1];
  return { sets, reps, repsLabel: amrap ? `${reps}+` : undefined, weightLb: weight, loadLabel: load(weight) };
}

/** Monday easy run, minutes per week. */
const RUN_MINUTES = [20, 20, 25, 30, 35, 40];
/** Wednesday main perg: how many 4-minute pieces. */
const PERG_PIECES = [3, 3, 4, 4, 4, 4];
/** Friday easy perg, minutes per week. */
const EASY_PERG_MINUTES = [20, 20, 25, 25, 30, 30];
const PERG_WARMUP = 10;
const PERG_COOLDOWN = 5;

// ---------------------------------------------------------------------------
// Shared blocks
// ---------------------------------------------------------------------------

/** One warm-up move: mobility or activation, kept to 1–2 sets. */
function prep(
  name: string, hevyTitle: string, sets: number, reps: number, repsLabel: string, cue: string
): ProgramExercise {
  return {
    name, hevyTitle, tier: "MOBILITY", restSeconds: 0,
    rx: fixed({ sets, reps, repsLabel, weightLb: null, loadLabel: "" }),
    cue,
  };
}

/** A timed warm-up hold (stretch or position), 1 set. */
function hold(name: string, hevyTitle: string, seconds: number, repsLabel: string, cue: string): ProgramExercise {
  return {
    name, hevyTitle, tier: "MOBILITY", restSeconds: 0,
    rx: fixed({ sets: 1, seconds, repsLabel, weightLb: null, loadLabel: "" }),
    cue,
  };
}

/** One part of a run, perg or team session. These days never go to Hevy, so there is no template title. */
function endurance(name: string, tier: "EASY" | "HARD", scheme: (week: number) => string, cue: ProgramExercise["cue"]): ProgramExercise {
  return {
    name, hevyTitle: "", tier, restSeconds: 0,
    rx: (w) => ({ sets: 1, scheme: scheme(w), weightLb: null, loadLabel: "" }),
    cue,
  };
}

const EASY_ROW: ProgramExercise = {
  name: "Easy row or bike", hevyTitle: "Rowing Machine", tier: "MOBILITY", restSeconds: 0,
  rx: fixed({ sets: 1, seconds: 120, weightLb: null, loadLabel: "easy" }),
  cue: "2 minutes, easy pace. Just raise your temperature.",
};

const THREAD_NEEDLE = prep("Thread the Needle", "Thread the Needle", 1, 6, "6 / side",
  "On all fours, slide one arm under the body and rotate the upper back. Opens the thoracic spine for bench and the paddle stroke.");
const PULL_APART = prep("Banded Pull Apart", "Band Pullaparts", 1, 15, "15",
  "Arms straight, pull the band to your chest by squeezing the shoulder blades. Wakes up the rear delts before pressing.");
const SCAP_PULLUP = prep("Scapular Pull-up", "Scapular Pull Ups", 1, 8, "8",
  "Hang from the bar, arms straight, pull the shoulder blades down without bending the elbows. Primes the lats right before pull-ups.");
const WALL_SLIDE = prep("Serratus Wall Slide", "Serratus Wall Slide", 2, 10, "10",
  "Forearms on the wall, pinkies forward, a light lean into it. Slide the arms up into a Y while pushing the wall away, so the shoulder blades wrap forward around the ribs. Ribs down. Stop the rep where the left blade starts to lift off.");
const PUSH_UP_PLUS = prep("Push-up Plus", "Push Up Plus", 1, 10, "10",
  "From the top of a push-up (or hands on a bench), keep the elbows locked and push the floor away a little more, so the upper back rounds slightly, hold 1 s, then let the blades come together. Serratus activation.");
const DISLOCATORS = prep("Shoulder Dislocators", "Shoulder Dislocators", 1, 10, "10",
  "Wide grip on a band, dowel or towel. Arms straight, slowly sweep overhead and behind you, then back. Widen the grip until it is smooth and pain-free. Shoulder range for bench and pull-ups.");
const ELEPHANT_WALK = hold("Elephant Walk", "Elephant Walk", 45, "45 s",
  "Hands on the floor (or on shins), hips high, legs nearly straight. Slowly alternate bending one knee and pressing the other heel down, so the hamstrings floss back and forth. Short, slow steps. Do it before the lifts, and stretch the hamstrings a little deeper each week.");
const DEEP_SQUAT_HOLD = hold("Deep Squat Hold", "Deep Squat Hold", 30, "30 s",
  "Heels down, toes slightly out, elbows pressing the knees out, chest tall. Rock gently side to side. Squat depth with no load on the spine.");
const LATERAL_LUNGE = prep("Lateral Lunge", "Lateral Lunge", 1, 6, "6 / side",
  "Big step out to the side, sit back on that hip, keep the other leg straight and both feet flat. Groin and glute mobility for squats.");
const SPIDERMAN = prep("Spiderman Lunge", "Spiderman", 1, 5, "5 / side",
  "Step into a deep lunge with the foot outside the same-side hand, elbow driving toward the instep. Hips and adductors.");
const LIZARD = prep("Lizard Lunge", "Lizard Lunges", 1, 5, "5 / side",
  "Deep lunge with both hands inside the front foot. Hold the bottom for a breath, then drop the front knee out and in. Hips and groin.");
const OPEN_BOOK = prep("Open Book", "Open Book Rotation", 1, 6, "6 / side",
  "Lying on your side, knees stacked. Rotate the top arm open and follow it with the eyes. Upper back rotation for the paddle.");
const ANKLE_ROCKS = prep("Ankle Rocks", "Ankle Dorsiflexion Rocks", 1, 8, "8 / side",
  "Half-kneeling, heel flat, knee glides over the toes. Ankle range for squat depth.");

// Forearm finisher at the end of every gym day (asked for on Dec 11): keeps the finger and wrist
// extensors balanced against all the gripping on the paddle, to head off finger and forearm tendinitis.
const FOREARM_FINISHER: ProgramExercise[] = [
  {
    name: "Wrist Curl (finisher)", hevyTitle: "Wrist Curl", tier: "ELBOW", restSeconds: 0, superset: "F",
    rx: fixed({ sets: 2, reps: 15, repsLabel: "15", weightLb: 20, loadLabel: "20 lb" }),
    cue: "Superset with the reverse wrist curl. Palm up, let the DB roll to the fingertips, then curl it all the way up. Before the first set, do 2 × 20 rubber-band finger extensions. You did 20 × 15 on Dec 18.",
  },
  {
    name: "Reverse Wrist Curl (finisher)", hevyTitle: "Wrist Extension", tier: "ELBOW", restSeconds: 45, superset: "F",
    rx: fixed({ sets: 2, reps: 12, repsLabel: "12–15", weightLb: 20, loadLabel: "20 lb" }),
    cue: "Palm down, 3 s lowering. You did 20 × 12 on Dec 18. Build both sets to 15, then add weight. Stop if the elbow goes over 3/10.",
  },
];

// Gym warm-up: band pull apart → shoulder dislocators (every day) → rotating mobility moves. The two lists
// per day alternate: odd weeks use the first, even weeks the second. Tuesday skips the row and the leg work,
// since the pool comes right before it.
const ROTATING_WARMUP: Record<"Tue" | "Thu" | "Sun", ProgramExercise[][]> = {
  Tue: [[THREAD_NEEDLE], [OPEN_BOOK]],
  Thu: [
    [ELEPHANT_WALK, DEEP_SQUAT_HOLD, LATERAL_LUNGE],
    [ELEPHANT_WALK, SPIDERMAN, ANKLE_ROCKS],
  ],
  Sun: [
    [ELEPHANT_WALK, THREAD_NEEDLE, OPEN_BOOK],
    [ELEPHANT_WALK, LIZARD, THREAD_NEEDLE],
  ],
};
function gymWarmup(key: keyof typeof ROTATING_WARMUP, week: number): ProgramExercise[] {
  const rotation = ROTATING_WARMUP[key][(week - 1) % 2];
  return [...(key === "Tue" ? [] : [EASY_ROW]), PULL_APART, DISLOCATORS, ...rotation];
}

/** Every warm-up move a day can have in any week (used to tell warm-up sets apart from work in logs). */
export function allWarmupTitles(day: ProgramDay): string[] {
  const titles = new Set<string>();
  for (let w = 1; w <= PROGRAM_WEEKS; w++) {
    for (const ex of day.warmup(w)) {
      titles.add(ex.hevyTitle);
      for (const p of ex.primer ?? []) titles.add(p.hevyTitle);
    }
  }
  return [...titles];
}

/** The one-line warm-up summary shown above a day's exercises. */
function warmupNote(warmup: ProgramExercise[]): string {
  const list = warmup
    .filter((ex) => ex !== EASY_ROW)
    .map((ex) => {
      const rx = ex.rx(1);
      return `${ex.name} ${rx.repsLabel ?? (rx.seconds ? `${rx.seconds} s` : rx.reps)}`;
    })
    .join(" · ");
  const row = warmup.includes(EASY_ROW) ? "2 min easy row or bike → " : "";
  return `Warm-up (1 set each): ${row}${list} → 1–2 ramp sets on the first lift.`;
}

/** Hevy sets for a warm-up move, one per prescribed set. */
export function warmupSets(ex: ProgramExercise): RampSet[] {
  const { sets, reps, seconds } = ex.rx(1);
  return Array.from({ length: sets }, () => ({ weightLb: null, reps, seconds }));
}

// ---------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------

/** Last-set instruction on the T1 AMRAP lifts. */
const lastSet = (week: number) =>
  isRampIn(week) ? "Ramp-in week: stop the last set with 2 reps left." : "Last set is as many clean reps as you can, 1 left in the tank.";
const T1_RULE = "Every set at 3 → next step. A miss keeps the weight and goes to 6 × 2+, then 10 × 1+; after that, test a 5RM and restart at 85% of it.";
const T2_RULE = "Every set at 10 → +5 lb. A miss keeps the weight and goes to 3 × 8, then 3 × 6.";

export const PROGRAM_DAYS: ProgramDay[] = [
  {
    key: "Mon", kind: "run", offset: 0, title: "Easy run",
    minutes: (w) => RUN_MINUTES[w - 1],
    note: () => "The day after heavy bench and pull-ups, so it gives the upper body a rest.",
    warmup: () => [],
    exercises: [
      endurance("Easy run", "EASY", (w) => `${RUN_MINUTES[w - 1]} min`, (w) =>
        isRampIn(w)
          ? "Only 20 minutes for the first two weeks, so the shins and calves get used to it. Conversational pace: you can speak in full sentences."
          : "Conversational pace: you can speak in full sentences. If the legs are still heavy from Saturday, repeat last week's time instead of adding."),
    ],
  },
  {
    key: "Tue", kind: "gym", offset: 1, title: "Afterburn · Pool · Bench volume · Bench pull",
    minutes: () => 60,
    note: (w) => `Pool first: 20 min of paddling, steady, technique over power. ${warmupNote(gymWarmup("Tue", w))}`,
    warmup: (w) => gymWarmup("Tue", w),
    exercises: [
      {
        name: "Bench Press · volume", hevyTitle: "Bench Press (Barbell)", tier: "T2", restSeconds: 120,
        rx: (w) => ladderRx(BENCH_VOLUME, w),
        ramp: (w) => barRamp(BENCH_VOLUME[w - 1][2]),
        cue: `The lighter bench of the week, in 10s. You did 176 × 6 × 4 on Dec 29 and 175 × 8, 8, 7, 4 on Dec 21; this is less weight for more reps, straight after the pool. ${T2_RULE} Shoulder blades pinned, modest arch, stop if the shoulder pinches.`,
      },
      {
        name: "Bench Pull", hevyTitle: "Bench Pull", tier: "T2", restSeconds: 90,
        rx: (w) => ladderRx(BENCH_PULL, w),
        cue: `Bar to the bench on every rep, no hip drive, 1 s squeeze. You did 115 × 10 and 135 × 8, 8 on Dec 29, and 115 × 8, 10, 12 on Dec 25. ${T2_RULE}`,
      },
      ...FOREARM_FINISHER,
    ],
  },
  {
    key: "Wed", kind: "perg", offset: 2, title: "Main perg · 256 McCaul",
    minutes: (w) => PERG_WARMUP + PERG_PIECES[w - 1] * 4 + (PERG_PIECES[w - 1] - 1) * 3 + PERG_COOLDOWN,
    note: () => "The hard paddling session of the week. If the team sets its own piece that day, do that one instead, not both.",
    warmup: () => [],
    exercises: [
      endurance("Warm-up", "EASY", () => `${PERG_WARMUP} min`, "Easy paddling, building over the last 3 minutes. Switch sides halfway."),
      endurance("Main pieces", "HARD", (w) => `${PERG_PIECES[w - 1]} × 4 min`, (w) =>
        `The Norwegian 4 × 4: each piece at 90–95% of max heart rate by the end, with 3 min of easy paddling between. Pace it so the last piece matches the first. Alternate sides by piece. ${
          isRampIn(w) ? "Three pieces while you ease in." : "Hold the pieces and raise the pace once all four are even."
        }`),
      endurance("Cool-down", "EASY", () => `${PERG_COOLDOWN} min`, "Easy paddling until your breathing settles."),
    ],
  },
  {
    key: "Thu", kind: "gym", offset: 3, title: "Deadlift · Split squat · Shoulder prehab",
    minutes: () => 60,
    note: (w) => warmupNote(gymWarmup("Thu", w)),
    warmup: (w) => gymWarmup("Thu", w),
    exercises: [
      {
        name: "Deadlift", hevyTitle: "Deadlift (Barbell)", tier: "T1", restSeconds: 150,
        rx: (w) => ladderRx(DEADLIFT, w),
        ramp: (w) => dlRamp(DEADLIFT[w - 1][2]),
        cue: "The only heavy leg day of the week. Starts light on purpose, the morning after the hard perg, and adds 10 lb a week when every set hits 3. No all-out sets: 295 × 3, 3, 2 on Dec 11 brought a head rush up the neck. Set the bar down and breathe on every rep, neck neutral, always 2 reps left. A miss keeps the weight and goes to 6 × 2. A sudden, severe headache means stop and get it checked the same day.",
      },
      {
        name: "Bulgarian Split Squat", hevyTitle: "Bulgarian Split Squat (Barbell)", tier: "T2", restSeconds: 90,
        rx: (w) => ({ ...ladderRx(SPLIT_SQUAT, w), repsLabel: "8 / leg" }),
        cue: "Stands in for the back squat because of the groin. You did 75 × 6, 8, 8 on Dec 16. Every set at 8 → +5 lb. A miss keeps the weight and goes to 3 × 6. Stop if the groin goes over 3/10.",
      },
      {
        name: "Half-Kneeling Landmine Press", hevyTitle: "Single Arm Landmine Press (Barbell)", tier: "T3", restSeconds: 60,
        primer: [WALL_SLIDE, PUSH_UP_PLUS],
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12 / side", weightLb: 10, loadLabel: "bar + 10 lb" }),
        cue: "Prehab for the left shoulder blade that wings overhead, so keep it light. You did 10 × 8, 8 on Dec 21. Reach at the top so the blade wraps around the ribs. Left side first, and end the set if the blade pops out. If it keeps winging, or you get pain, numbness or weakness, see a physio.",
      },
      {
        name: "Nautilus Rear Delt Fly", hevyTitle: "Nautilus Rear Delt Fly", tier: "T3", restSeconds: 0, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 50, loadLabel: "50 lb" }),
        cue: "Superset with the crunch. Lead with the elbows, no shrugging. You did 50 × 9, 11, 11 on Dec 21. Every set at 12 → +5 lb.",
      },
      {
        name: "Machine Crunch", hevyTitle: "Crunch (Machine)", tier: "CORE", restSeconds: 60, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 70, loadLabel: "70 lb" }),
        cue: "Superset with the rear delt fly. Curl the ribs to the hips, slow return. You did 70 × 8, 8, 8 on Dec 20. Every set at 12 → +5 lb.",
      },
      {
        name: "Hip Adduction", hevyTitle: "Hip Adduction (Machine)", tier: "T3", restSeconds: 0, superset: "B",
        rx: fixed({ sets: 2, reps: 10, repsLabel: "10–12", weightLb: 40, loadLabel: "40 lb" }),
        cue: "Groin strength, which you have been adding on your own. Superset with the abduction. You did 40 × 10, 11 on Dec 21. Both sets at 12 → +5 lb. Pain under 3/10.",
      },
      {
        name: "Hip Abduction", hevyTitle: "Hip Abduction (Machine)", tier: "T3", restSeconds: 45, superset: "B",
        rx: fixed({ sets: 2, reps: 10, repsLabel: "10–12", weightLb: 115, loadLabel: "115 lb" }),
        cue: "You did 110 × 12, 12 on Dec 21, the top of the range, so 115 now. Both sets at 12 → +5 lb.",
      },
      ...FOREARM_FINISHER,
    ],
  },
  {
    key: "Fri", kind: "perg", offset: 4, title: "Easy perg · Technique",
    minutes: (w) => EASY_PERG_MINUTES[w - 1],
    note: () => "First session to drop if you feel cooked. It keeps you fresh for Saturday.",
    warmup: () => [],
    exercises: [
      endurance("Steady perg", "EASY", (w) => `${EASY_PERG_MINUTES[w - 1]} min`,
        "Easy enough to talk. Pick one technique point for the day: reach, catch or rotation. Switch sides every 5 minutes. If it starts to feel like work, back off."),
    ],
  },
  {
    key: "Sat", kind: "team", offset: 5, title: "Team practice · Endurance circuit · Pool",
    minutes: () => null,
    note: () => "The second hard day of the week. The team runs it, so there is nothing to add.",
    warmup: () => [],
    exercises: [
      endurance("Endurance circuit", "HARD", () => "Team-led", "Pace the first round so the last one looks the same. Heavy bench is tomorrow, so don't take push-ups to failure."),
      endurance("Pool paddling", "HARD", () => "Team-led", "Eat and drink properly afterwards. It decides how Sunday goes."),
    ],
  },
  {
    key: "Sun", kind: "gym", offset: 6, title: "Bench heavy · Weighted pull-up · Accessories",
    minutes: () => 70,
    note: (w) => warmupNote(gymWarmup("Sun", w)),
    warmup: (w) => gymWarmup("Sun", w),
    exercises: [
      {
        name: "Bench Press · heavy", hevyTitle: "Bench Press (Barbell)", tier: "T1", restSeconds: 150,
        rx: (w) => ladderRx(BENCH_HEAVY, w, true),
        ramp: (w) => barRamp(BENCH_HEAVY[w - 1][2]),
        cue: (w) => `Straight sets, same weight. You did 195 × 3, 3, 3, 5 on Dec 5 and 209 × 2, 2, 2, 3 on Dec 25. ${lastSet(w)} ${T1_RULE} Feet planted, glutes on the bench.`,
      },
      {
        name: "Weighted Pull-up", hevyTitle: "Pull Up (Weighted)", tier: "T1", restSeconds: 120,
        rx: (w) => ladderRx(PULLUP_HEAVY, w, true, belt),
        ramp: () => [{ weightLb: 0, reps: 5 }],
        primer: [SCAP_PULLUP],
        cue: (w) => `Picks up where you left off: +65 × 3, 3, 3, 3, 4 on Dec 13. Moves 2.5 lb at a time. ${lastSet(w)} ${T1_RULE} Dead hang, chin clearly over. Your best is +70 × 3 (Aug 10).`,
      },
      {
        name: "Chest-Supported Row (Nautilus Upper Back Row)", hevyTitle: "Nautilus Upper Back Row", tier: "T3", restSeconds: 0, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 6, repsLabel: "6–10", weightLb: 150, loadLabel: "150 lb" }),
        cue: "Superset with the lateral raise. Chest on the pad. You did 150 × 6, 6, 6 on Dec 13. Every set at 10 → +5 lb. If you feel cooked, stop after the pull-ups and skip the rest of the day.",
      },
      {
        name: "DB Lateral Raise", hevyTitle: "Lateral Raise (Dumbbell)", tier: "T3", restSeconds: 60, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 10, repsLabel: "10–15", weightLb: 20, loadLabel: "20s" }),
        cue: "Superset with the row. You did 20s × 12, 12, 12 on Nov 29. Build to 15. Stop below the height where the left blade wings.",
      },
      {
        name: "Triceps Pushdown", hevyTitle: "Triceps Pushdown", tier: "T3", restSeconds: 0, superset: "B",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 50, loadLabel: "50 lb" }),
        cue: "Superset with the hammer curl. Full lockout, 2 s down. You did 50 × 12, 8, 8 on Dec 21. Every set at 12 → +5 lb.",
      },
      {
        name: "Hammer Curl", hevyTitle: "Hammer Curl (Dumbbell)", tier: "T3", restSeconds: 60, superset: "B",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 30, loadLabel: "30s" }),
        cue: "3 s lowering, no swinging. You did 30s × 8, 8, 8 on Dec 18. Heavy hammer curls have flared the elbow before, so drop to 25s if it goes over 3/10.",
      },
      {
        name: "Weighted Russian Twist", hevyTitle: "Russian Twist (Weighted)", tier: "CORE", restSeconds: 45,
        rx: (w) => ({ sets: acc(w), reps: 14, repsLabel: "14–20", weightLb: 10, loadLabel: "10 lb" }),
        cue: "Turn from the trunk, not the arms, the paddle pattern. You did 10 × 14, 14, 14 on Dec 20.",
      },
      ...FOREARM_FINISHER,
    ],
  },
];

/** The days that are lifted, logged and pushed to Hevy. */
export const GYM_DAYS = PROGRAM_DAYS.filter((d) => d.kind === "gym");

/** The exercises a day actually has in a given week (drops week-limited make-ups from other weeks). */
export function exercisesFor(day: ProgramDay, week: number): ProgramExercise[] {
  return day.exercises.filter((ex) => !ex.weeks || ex.weeks.includes(week));
}

/** Label like "A1" / "A2" for an exercise inside a superset group, or null when it is not in one. */
export function supersetPosition(list: ProgramExercise[], index: number): string | null {
  const tag = list[index].superset;
  if (!tag) return null;
  let n = 1;
  for (let i = index - 1; i >= 0 && list[i].superset === tag; i--) n++;
  return `${tag}${n}`;
}

/** Custom Hevy exercises this program needs that aren't in Hevy's built-in library. */
export const CUSTOM_HEVY_EXERCISES: {
  title: string;
  type: "reps_only" | "duration";
  primary_muscle_group: string;
  equipment: string;
}[] = [
  { title: "Open Book Rotation", type: "reps_only", primary_muscle_group: "upper_back", equipment: "none" },
  { title: "Deep Squat Hold", type: "duration", primary_muscle_group: "quadriceps", equipment: "none" },
  { title: "Serratus Wall Slide", type: "reps_only", primary_muscle_group: "shoulders", equipment: "none" },
  { title: "Push Up Plus", type: "reps_only", primary_muscle_group: "shoulders", equipment: "none" },
];

// ---------------------------------------------------------------------------
// Display helpers (shared by the page and the Hevy notes)
// ---------------------------------------------------------------------------

export function schemeLabel(p: Prescription): string {
  if (p.scheme) return p.scheme;
  const reps = p.repsLabel ?? (p.seconds ? `${p.seconds} s` : p.meters ? `${p.meters} m` : String(p.reps ?? ""));
  return `${p.sets} × ${reps}`;
}

export function minutesLabel(day: ProgramDay, week: number): string {
  const min = day.minutes(week);
  return min == null ? "Team-led" : `≈${min} min`;
}

export function rampLabel(sets: RampSet[]): string {
  return sets
    .map((s) => {
      const w = s.weightLb === BAR ? "bar" : s.weightLb === 0 ? "BW" : s.weightLb == null ? "" : String(s.weightLb);
      return `${w}×${s.reps ?? `${s.seconds}s`}`;
    })
    .join(" · ");
}

export function cueFor(ex: ProgramExercise, week: number): string {
  return typeof ex.cue === "function" ? ex.cue(week) : ex.cue;
}

export function restLabel(seconds: number): string {
  if (seconds === 0) return "";
  if (seconds >= 150) return "2:30";
  if (seconds >= 120) return "2 min";
  if (seconds >= 75) return "60–90 s";
  return `${seconds} s`;
}

/** Calendar date for a day of a week, as YYYY-MM-DD (no timezone math — the program is date-based). */
export function dayDate(week: number, day: ProgramDay): string {
  const [y, m, d] = PROGRAM_START.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + (week - 1) * 7 + day.offset));
  return date.toISOString().slice(0, 10);
}

/** Which program week a calendar date (YYYY-MM-DD) falls in: 0 before the start, PROGRAM_WEEKS + 1 after the end. */
export function weekForDate(isoDate: string): number {
  const start = Date.parse(`${PROGRAM_START}T00:00:00Z`);
  const days = Math.floor((Date.parse(`${isoDate}T00:00:00Z`) - start) / 86_400_000);
  if (days < 0) return 0;
  return Math.min(PROGRAM_WEEKS + 1, Math.floor(days / 7) + 1);
}

export function hevyRoutineTitle(week: number, day: ProgramDay): string {
  return `${ROUTINE_PREFIX} W${week} ${day.key} · ${day.title}`;
}

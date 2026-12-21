// "Regressive Underload": a fixed 7-week block (Nov 16 – Jan 3, 2027), six build weeks and a test week,
// run straight after the Comeback Block (Oct 5 – Nov 15) and its bench test.
//
// This file is the single source of truth for the program: the
// /dashboard/program page renders it, and scripts/push-program.ts turns it
// into Hevy routines in the block's Hevy folder. Loads are in pounds (how the
// athlete trains); the Hevy push converts to kg. Kept dependency-free so the
// push script can import it with a plain relative path.
//
// Structure, with sources on the program page:
//  - Bench 3×/week in the Zourdos et al. 2016 day order (volume → lighter
//    middle day → heavy): Mon 5×8, Wed paused bench 4×5, Fri 5×5+.
//  - Deadlift 2×/week as GZCLP's T1/T2 pair: Fri 5×3+ heavy, Mon 3×8.
//  - Squat once, on Wednesday (5×5).
//  - Weighted pull-up 5×3+ on Sunday; Friday bodyweight pull-ups train for an
//    AMRAP test: one max set, then sub-max sets to a weekly rep total
//    (Armstrong program / 7 Weeks to 50 Pull-Ups).
//  - Weeks 1–6 build with one rule per lift. Week 7 (Dec 28 – Jan 3) is the test
//    week: a 3RM bench and a bodyweight pull-up AMRAP on Friday, everything else light.
//    The deload comes after the block, and the athlete takes that week off.
// Starting loads come from the athlete's Hevy logs between Nov 2 and Nov 15, 2026.

export const PROGRAM_NAME = "Regressive Underload";
export const PROGRAM_START = "2026-11-16"; // Monday of week 1
export const PROGRAM_WEEKS = 7;
export const HEVY_FOLDER_TITLE = "Regressive Underload";
/** Every Hevy routine of this block starts with this; it links logged workouts back to sessions. */
export const ROUTINE_PREFIX = "RU";
/** Week 7 is the test week: fewer sets and lighter loads, with the 3RM bench and the bodyweight pull-up AMRAP on Friday. */
export const TEST_WEEK = 7;
/** Week 3 also has a test: the pull-up AMRAP and the 3RM bench on Sat Dec 5, with Friday and Sunday done as one day. */
export const DEC5_WEEK = 3;
const isTest = (w: number) => w === TEST_WEEK || w === DEC5_WEEK;
/**
 * Shoulder tweak on Dec 5 (bench 3RM day): pain on the outside of the shoulder when the hand slides across the body
 * toward the armpit, most likely an irritated rotator cuff tendon / bursa. Week 4 is a recovery week: pressing drops
 * about 20%, elbows tucked, no AMRAPs, no overhead pressing, lateral raises or pec fly, weighted pull-ups at bodyweight.
 * On Dec 8, with the shoulder still sore, week 4 became a full deload: Wednesday's paused bench is skipped, everything
 * else is lighter with fewer sets, with rotator cuff rehab at the start of every gym day.
 * On Dec 13 the shoulder was fine, so weeks 5–6 drop every shoulder adjustment and pick the original progression back up.
 */
export const SHOULDER_WEEK = 4;
const SHOULDER_REHAB_WEEKS = [4];

export type Tier = "T1" | "T2" | "T3" | "ELBOW" | "CORE" | "MOBILITY";
export type DayKey = "Mon" | "Wed" | "Thu" | "Fri" | "Sun";

/** One prescription for one week. `reps` is the per-set target (the bottom of a range). */
export type Prescription = {
  sets: number;
  reps?: number;
  /** Display override for the reps part, e.g. "3+", "6–10", "12 / side". */
  repsLabel?: string;
  seconds?: number;
  meters?: number;
  /** Working-set load in lb. Added load for weighted bodyweight moves (0 = bodyweight). Null = not loaded / pick on the day. */
  weightLb: number | null;
  loadLabel: string;
};

export type RampSet = { weightLb: number | null; reps?: number; seconds?: number };

export type ProgramExercise = {
  name: string;
  /** Exact Hevy exercise-template title the push script resolves. */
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
  /** Day offset from the Monday of the week. */
  offset: number;
  /** Per-week override of `offset` (a session moved to another day that week). */
  offsetByWeek?: Record<number, number>;
  title: string;
  paddle: boolean;
  minutes: number;
  /** Same every week (the Thursday home session) — pushed to Hevy once instead of per week. */
  repeatsWeekly: boolean;
  /** One-line intro shown above the exercises (the warm-up for gym days). */
  note: (week: number) => string;
  /** The warm-up for a given week (rotates; the shoulder pair stays). */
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

/** Bar ramp: one set of 10 with the bar, plus one ~70% single-triple only when the work weight is heavy. */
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

const pullUpRamp = (): RampSet[] => [{ weightLb: 0, reps: 5 }];

const fixed = (p: Prescription) => () => p;


/** Test week and the week 4 deload: accessories drop to 2 sets at the same load. */
const acc = (week: number, sets = 3) => (week === TEST_WEEK || week === SHOULDER_WEEK ? 2 : sets);

// ---------------------------------------------------------------------------
// Ladders: [sets, reps, lb] per week, weeks 1–7. Week 7 is the test week.
// The planned climb assumes every set is hit; the update workflow follows the
// lifter (a miss repeats the load, a beaten plan rebases from what was lifted).
// ---------------------------------------------------------------------------

type Step = [number, number, number];

/** Week 4 on every bench ladder was the Dec 5 shoulder deload. Weeks 5–6 resume the original ladders: the deload takes the place of the week 4 step and the climb carries on, as after a 5/3/1 deload (the lift goes up, it does not repeat). */
/** Monday bench volume: 4 × 8 with one rule, +5 lb after a week where every set hit 8, otherwise repeat. Logged 155 × 8 × 4 (Nov 16), 160 × 8 × 5 (Nov 23) and 170 × 8 × 4 (Nov 30, every rep, e1RM 215). Week 4 became a deload (95 × 8 logged Dec 7 with the shoulder still sore); on Dec 11 Friday bench went 135 × 5, 155 × 5, 5 with the shoulder feeling good, and the shoulder was fine on Dec 13, so week 5 resumed at 180. Logged 175 × 8, 7 on Dec 14 (then 135 back-offs after a shoulder twinge): a set short, so week 6 repeats 175. */
const BENCH_VOLUME: Step[] = [[4, 8, 150], [5, 8, 155], [4, 8, 165], [4, 8, 95], [4, 8, 180], [4, 8, 175], [3, 5, 135]];
/** Wednesday paused bench 4 × 5. Logged 165 × 5, 5, 5, 4 (Nov 18), 170 × 5 × 4 (Nov 25, all sets) and 180 × 5, 5, 5, 4 (Dec 16, 25 lb over the planned 155, last set a rep short and the pauses not held well). A missed set repeats the load, so week 6 is 180 × 5 × 4 again with strict pauses. */
const PAUSED_BENCH: Step[] = [[4, 5, 165], [4, 5, 170], [4, 5, 175], [3, 5, 135], [4, 5, 155], [4, 5, 180], [3, 5, 145]];
/** Friday bench heavy 5 × 5+ (last set AMRAP). Logged 185 × 4 × 5 on Nov 20, 10 lb over the plan but a rep short on every set, so 185 repeats. Week 5 (Dec 18, Justin's call): straight sets at 205 × 3, 3, 3, 3+, the weight of his Dec 5 top triple (205 × 3, then 195 × 3, 3, 3, 5). */
const BENCH_HEAVY: Step[] = [[5, 5, 175], [5, 5, 185], [5, 5, 190], [3, 8, 105], [4, 3, 205], [5, 5, 200], [3, 3, 155]];
/** Wednesday squat 5 × 5, the only squat day. Logged 225 × 5, 5 on Nov 25 (25 lb over the plan, 2 of 5 sets), so 225 repeats as a full 5 × 5 before it climbs. */
const SQUAT: Step[] = [[5, 5, 200], [5, 5, 200], [5, 5, 225], [3, 5, 185], [5, 5, 235], [5, 5, 240], [3, 5, 185]];
/** Monday deadlift 3 × 8 (GZCLP T2). Logged 225 × 8, 8, 8 on Nov 16; not logged on Nov 23 or Nov 30, so 230 repeats in week 4. */
const DEADLIFT_VOLUME: Step[] = [[3, 8, 225], [3, 8, 230], [3, 8, 230], [3, 8, 230], [3, 8, 235], [3, 8, 240], [2, 5, 205]];
/** Friday deadlift 5 × 3+ (GZCLP T1). Skipped Nov 20; 255 × 5, 5 on Nov 27 was only 2 of 5 sets, so 255 repeats in week 3. Before that: 275 × 3, 2, 2 (Nov 6), which missed reps. */
const DEADLIFT_HEAVY: Step[] = [[5, 3, 255], [5, 3, 255], [5, 3, 255], [3, 3, 225], [5, 3, 275], [5, 3, 285], [3, 3, 225]];
/** Sunday weighted pull-up, added lb. Logged +65 × 3, 3, 2 then +62.5 × 3, 3 (Nov 22) and +62.5 × 4 × 5 (Nov 29). Double progression in a 4–5 rep range: one step a week, reps then load. 5 × 4 at 62.5, then 5 × 5 at 62.5, then +2.5 lb and back to 5 × 4 at 65, then 5 × 5 at 65. The load only moves 2.5 lb every second week, and only if every set hit the top. After the Dec 5 shoulder tweak: bodyweight in the week 4 plan, then weighted again from Dec 13 under straight GZCLP T1 rules: 5 × 3+ at +65, +2.5 lb per successful Sunday, failure stages 6 × 2+ → 10 × 1+ → 5RM test and restart at 85%. */
const PULLUP_HEAVY: Step[] = [[5, 3, 65], [5, 3, 65], [5, 4, 62.5], [5, 3, 65], [5, 3, 67.5], [5, 3, 70], [3, 3, 45]];

/** Friday bodyweight pull-ups, weeks 1–6: one max set, then sets of `size` until the rep total is reached. */
const PULLUP_VOLUME: { total: number; size: number; sets: number }[] = [
  { total: 40, size: 6, sets: 6 },
  { total: 45, size: 6, sets: 7 },
  { total: 50, size: 7, sets: 7 },
  { total: 25, size: 5, sets: 5 },
  { total: 50, size: 7, sets: 7 },
  { total: 60, size: 7, sets: 8 },
];

/** Test bench work-up toward a 3RM: bar, then 135 × 5, 165 × 3, 180 × 1. */
const BENCH_TEST_RAMP: RampSet[] = [
  { weightLb: BAR, reps: 10 },
  { weightLb: 135, reps: 5 },
  { weightLb: 165, reps: 3 },
  { weightLb: 180, reps: 1 },
];

function ladderRx(ladder: Step[], week: number, amrap = false, load: (v: number) => string = lb): Prescription {
  const [sets, reps, weight] = ladder[week - 1];
  const plus = amrap && week !== TEST_WEEK && week !== SHOULDER_WEEK;
  return { sets, reps, repsLabel: plus ? `${reps}+` : undefined, weightLb: weight, loadLabel: load(weight) };
}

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

const EASY_ROW: ProgramExercise = {
  name: "Easy row or bike", hevyTitle: "Rowing Machine", tier: "MOBILITY", restSeconds: 0,
  rx: fixed({ sets: 1, seconds: 120, weightLb: null, loadLabel: "easy" }),
  cue: "2 minutes, easy pace. Just raise your temperature.",
};

const CAT_CAMEL = prep("Cat-Camel", "Cat-Camel", 1, 8, "8",
  "On all fours, round the back up then sag it down, slowly. Warms up the spine before loading it.");
const THREAD_NEEDLE = prep("Thread the Needle", "Thread the Needle", 1, 6, "6 / side",
  "On all fours, slide one arm under the body and rotate the upper back. Opens the thoracic spine for bench and the paddle stroke.");
const BIRD_DOG = prep("Bird Dog", "Bird Dog", 1, 6, "6 / side",
  "Reach the opposite arm and leg out long, hips level, 3 s hold. Trunk control for rowing and carries.");
const PULL_APART = prep("Banded Pull Apart", "Band Pullaparts", 1, 15, "15",
  "Arms straight, pull the band to your chest by squeezing the shoulder blades. Wakes up the rear delts before pressing.");
const DEAD_BUG = prep("Dead Bug", "Dead Bug", 1, 6, "6 / side",
  "Low back flat on the floor, extend the opposite arm and leg slowly. Bracing practice for heavy pulls.");
const SCAP_PULLUP = prep("Scapular Pull-up", "Scapular Pull Ups", 1, 8, "8",
  "Hang from the bar, arms straight, pull the shoulder blades down without bending the elbows. Primes the lats right before pull-ups.");
// Serratus primers for the left shoulder blade winging on overhead pressing (reported Dec 21), right before Monday's press.
const WALL_SLIDE = prep("Serratus Wall Slide", "Serratus Wall Slide", 2, 10, "10",
  "Forearms on the wall, pinkies forward, a light lean into it. Slide the arms up into a Y while pushing the wall away, so the shoulder blades wrap forward around the ribs. Ribs down. Stop the rep where the left blade starts to lift off.");
const PUSH_UP_PLUS = prep("Push-up Plus", "Push Up Plus", 1, 10, "10",
  "From the top of a push-up (or hands on a bench), keep the elbows locked and push the floor away a little more, so the upper back rounds slightly, hold 1 s, then let the blades come together. Serratus activation.");

// Rotator cuff rehab for the Dec 5 shoulder tweak, first thing on every gym day in the week 4 deload.
const BAND_EXTERNAL_ROTATION: ProgramExercise = {
  name: "Band External Rotation", hevyTitle: "Band External Rotation", tier: "MOBILITY", restSeconds: 30,
  weeks: SHOULDER_REHAB_WEEKS,
  rx: fixed({ sets: 2, reps: 15, repsLabel: "15 / arm", weightLb: null, loadLabel: "light band" }),
  cue: "Shoulder rehab. Elbow pinned to your side (a rolled towel under the arm helps), bent 90°. Rotate the hand out against a light band, 2 s back in. Should feel like work on the back of the shoulder, never pain on the outside. Do the sore side and the good side.",
};
const FACE_PULL_REHAB: ProgramExercise = {
  name: "Face Pull (light)", hevyTitle: "Face Pull", tier: "MOBILITY", restSeconds: 45,
  weeks: SHOULDER_REHAB_WEEKS,
  rx: fixed({ sets: 2, reps: 15, repsLabel: "15", weightLb: null, loadLabel: "light, pick on the day" }),
  cue: "Shoulder rehab. Rope at face height, pull to the eyes with the hands finishing beside the ears and the thumbs pointing back. Light enough for 15 smooth reps with a 1 s squeeze. Stop if the outside of the shoulder pinches.",
};
const SHOULDER_REHAB = [BAND_EXTERNAL_ROTATION, FACE_PULL_REHAB];

// Forearm finisher at the end of every gym day from week 5 (asked for on Dec 11): keeps the finger and wrist
// extensors balanced against all the gripping on the water, to head off finger and forearm tendinitis in paddling season.
const FOREARM_WEEKS = [5, 6, 7];
const WRIST_CURL_FINISHER: ProgramExercise = {
  name: "Wrist Curl (finisher)", hevyTitle: "Wrist Curl", tier: "ELBOW", restSeconds: 0, superset: "F", weeks: FOREARM_WEEKS,
  rx: fixed({ sets: 2, reps: 15, repsLabel: "15", weightLb: 20, loadLabel: "20 lb" }),
  cue: "Forearm finisher, superset with the reverse wrist curl. Forearm on the thigh or bench, palm up, let the DB roll down to the fingertips, then curl it all the way up. Slow and full range. Before the first set, do 2 × 20 rubber-band finger extensions (band around the fingertips, spread the fingers wide, 1 s hold). You did 20 × 14 on Dec 11.",
};
const WRIST_EXT_FINISHER: ProgramExercise = {
  name: "Reverse Wrist Curl (finisher)", hevyTitle: "Wrist Extension", tier: "ELBOW", restSeconds: 45, superset: "F", weeks: FOREARM_WEEKS,
  rx: fixed({ sets: 2, reps: 12, repsLabel: "12", weightLb: 20, loadLabel: "20 lb" }),
  cue: "Forearm finisher, superset with the wrist curl. Palm down, 3 s lowering. This side is usually the weak one in paddlers and the one that protects the elbow and fingers. You did 20 × 10 on Dec 11. Build to 15, then add weight. Stop if the elbow goes over 3/10.",
};
const FOREARM_FINISHER = [WRIST_CURL_FINISHER, WRIST_EXT_FINISHER];

/** A timed warm-up hold (stretch or position), 1 set. */
function hold(name: string, hevyTitle: string, seconds: number, repsLabel: string, cue: string): ProgramExercise {
  return {
    name, hevyTitle, tier: "MOBILITY", restSeconds: 0,
    rx: fixed({ sets: 1, seconds, repsLabel, weightLb: null, loadLabel: "" }),
    cue,
  };
}

// The shoulder pair stays in every gym warm-up. Everything after it rotates by day and week.
const DISLOCATORS = prep("Shoulder Dislocators", "Shoulder Dislocators", 1, 10, "10",
  "Wide grip on a band, dowel or towel. Arms straight, slowly sweep overhead and behind you, then back. Widen the grip until it is smooth and pain-free. Shoulder range for bench and pull-ups.");
const ELEPHANT_WALK = hold("Elephant Walk", "Elephant Walk", 45, "45 s",
  "Hands on the floor (or on shins), hips high, legs nearly straight. Slowly alternate bending one knee and pressing the other heel down, so the hamstrings floss back and forth. Short, slow steps. Do it before the lifts, and stretch the hamstrings a little deeper each week.");
const GREATEST_STRETCH = prep("World's Greatest Stretch", "World's Greatest Stretch", 1, 5, "5 / side",
  "Deep lunge, same-side hand inside the front foot. Rotate the other arm up to the ceiling, then sit back and straighten the front leg. Hips, hamstrings and upper back in one move.");
const HIP_FLEXOR_STRETCH = hold("Half-Kneeling Hip Flexor Stretch", "Half-Kneeling Hip Flexor Stretch", 30, "30 s / side",
  "Straight out of the greatest stretch: drop the back knee, squeeze that glute and tuck the pelvis. No arching of the low back.");
const PIGEON = hold("Pigeon Pose", "Pigeon Pose", 30, "30 s / side",
  "Front shin across the body, back leg long, hips square. Fold forward only as far as is comfortable. Opens the glutes and outer hip for squat and deadlift depth.");
const DEEP_SQUAT_HOLD = hold("Deep Squat Hold", "Deep Squat Hold", 30, "30 s",
  "Heels down, toes slightly out, elbows pressing the knees out, chest tall. Rock gently side to side. Squat depth with no load on the spine.");
const INCHWORM = prep("Inchworm", "Inchworm", 1, 6, "6",
  "Stand, hinge down, walk the hands out to a plank, then walk the feet back in. Straight legs where you can. Warms the hamstrings, shoulders and trunk together.");
const LATERAL_LUNGE = prep("Lateral Lunge", "Lateral Lunge", 1, 6, "6 / side",
  "Big step out to the side, sit back on that hip, keep the other leg straight and both feet flat. Groin and glute mobility for squats.");
const SPIDERMAN = prep("Spiderman Lunge", "Spiderman", 1, 5, "5 / side",
  "Step into a deep lunge with the foot outside the same-side hand, elbow driving toward the instep. Hips and adductors.");
const NINETY_NINETY = prep("90/90 Switches", "90/90s", 1, 5, "5 / side",
  "Sit with both knees bent at 90°, then rotate the knees across to the other side without using the hands. Hip internal and external rotation.");
const LIZARD = prep("Lizard Lunge", "Lizard Lunges", 1, 5, "5 / side",
  "Deep lunge with both hands inside the front foot. Hold the bottom for a breath, then drop the front knee out and in. Hips and groin.");
const OPEN_BOOK = prep("Open Book", "Open Book Rotation", 1, 6, "6 / side",
  "Lying on your side, knees stacked. Rotate the top arm open and follow it with the eyes. Upper back rotation for the paddle.");
const ANKLE_ROCKS = prep("Ankle Rocks", "Ankle Dorsiflexion Rocks", 1, 8, "8 / side",
  "Half-kneeling, heel flat, knee glides over the toes. Ankle range for squat depth.");

// Gym warm-up: 2 min row → band pull apart → shoulder dislocators (every day) → three rotating mobility moves.
// Elephant walk is in every one. The two lists per day alternate: odd weeks use the first, even weeks the second.
const ROTATING_WARMUP: Record<"Mon" | "Wed" | "Fri" | "Sun", ProgramExercise[][]> = {
  Mon: [
    [ELEPHANT_WALK, GREATEST_STRETCH, CAT_CAMEL],
    [ELEPHANT_WALK, PIGEON, INCHWORM],
  ],
  Wed: [
    [ELEPHANT_WALK, DEEP_SQUAT_HOLD, LATERAL_LUNGE],
    [ELEPHANT_WALK, SPIDERMAN, ANKLE_ROCKS],
  ],
  Fri: [
    [ELEPHANT_WALK, GREATEST_STRETCH, HIP_FLEXOR_STRETCH],
    [ELEPHANT_WALK, NINETY_NINETY, CAT_CAMEL],
  ],
  Sun: [
    [ELEPHANT_WALK, THREAD_NEEDLE, OPEN_BOOK],
    [ELEPHANT_WALK, LIZARD, THREAD_NEEDLE],
  ],
};
function gymWarmup(key: keyof typeof ROTATING_WARMUP, week: number): ProgramExercise[] {
  const rotation = ROTATING_WARMUP[key][(week - 1) % 2];
  return [EASY_ROW, PULL_APART, DISLOCATORS, ...rotation];
}
const THU_WARMUP = [BIRD_DOG, DEAD_BUG, ELEPHANT_WALK];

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
  return `Warm-up (≈6 min, 1 set each): 2 min easy row or bike → ${list} → 1–2 ramp sets on the first lift.`;
}

/** Hevy sets for a warm-up move, one per prescribed set. */
export function warmupSets(ex: ProgramExercise): RampSet[] {
  const { sets, reps, seconds } = ex.rx(1);
  return Array.from({ length: sets }, () => ({ weightLb: null, reps, seconds }));
}

// ---------------------------------------------------------------------------
// Days
// ---------------------------------------------------------------------------

const TEST_WEEK_CUE = "Test week: lighter and fewer sets so you come in fresh. Leave at least 3 reps in the tank on every set.";
const testWeekCue = (week: number, cue: string) => (week === TEST_WEEK ? TEST_WEEK_CUE : cue);
/** Pressing cue for the week 4 shoulder deload, on every bench variation. */
const SHOULDER_PRESS_SETUP = "Elbows tucked to about 45°, slightly narrower grip, shoulder blades pinned, and touch a little lower on the chest. Shoulder pain over 3/10 on a set ends the exercise for the day.";

export const PROGRAM_DAYS: ProgramDay[] = [
  {
    key: "Mon", offset: 0, title: "Bench volume · Deadlift volume · DB press", paddle: true, minutes: 65, repeatsWeekly: false,
    note: (w) => warmupNote(gymWarmup("Mon", w)),
    warmup: (w) => gymWarmup("Mon", w),
    exercises: [
      ...SHOULDER_REHAB,
      {
        name: "Bench Press · volume", hevyTitle: "Bench Press (Barbell)", tier: "T1", restSeconds: 120,
        rx: (w) => ladderRx(BENCH_VOLUME, w),
        ramp: (w) => barRamp(BENCH_VOLUME[w - 1][2]),
        cue: (w) =>
          testWeekCue(w,
            w === 4
              ? `Deload week after the Dec 5 shoulder tweak: you did 95 × 8 on Dec 7 with the shoulder still a bit iffy. Slow 2 s lowering, 1 s pause on the chest. ${SHOULDER_PRESS_SETUP}`
            : w >= 6
              ? "You did 175 × 8, 7 on Dec 14 (planned 180 × 8 × 4), then dropped to 135 × 10, 8, 8 after a minor shoulder twinge. The second set came up a rep short, so 175 repeats: 4 × 8. Every set at 8 is the goal; this is the last full volume week before the week 7 test. Shoulder blades pinned, modest arch, stop the exercise if the shoulder pinches."
            : w === 5
              ? "205 × 3, 3, 3, then a last set of 3+ at 205 (stop with a clean rep left). On Dec 5 you did 205 × 3 once, then 195 × 3, 3, 3, 5; now every set is at 205. Usual warm-up, no pyramid. Feet planted, glutes on the bench."
            : w >= 5
              ? `Back on the original ladder after the week 4 deload: ${w === 5 ? 180 : 185} × 8 × 4. You did 170 × 8 × 4 on Nov 30 (every rep, e1RM 215) and 205 × 3 on Dec 5. Every set at 8 → +5 lb next week; a set at 6–7 repeats the load. Shoulder blades pinned, modest arch.`
            : w === 1
              ? "You did 150 × 8, 8, 8 on Nov 2. Fixed 4 × 8 all block, weight only moves when every set hits 8. Same setup every set: modest arch, shoulder blades pinned (your Nov 2 note says the shoulder slipped on the first set), touch and press. If a set drops to 6–7, repeat the week."
              : "You did 160 × 8 × 5 on Nov 23, then 170 × 8 × 4 on Nov 30 (e1RM 215, every rep there). It stays 4 × 8 all block: every set at 8 → +5 lb next week (175, then 180). If a set drops to 6–7, repeat the load. Shoulder blades pinned, modest arch."),
      },
      {
        name: "Deadlift · volume", hevyTitle: "Deadlift (Barbell)", tier: "T2", restSeconds: 150,
        rx: (w) => ladderRx(DEADLIFT_VOLUME, w),
        ramp: (w) => dlRamp(DEADLIFT_VOLUME[w - 1][2]),
        cue: (w) =>
          testWeekCue(w,
            (w >= 6
              ? "GZCLP's T2 deadlift: the second, lighter pull of the week (Friday is the heavy one). You pulled 255 × 6, 3, 4 on Dec 14, 20 lb over the planned 235 and well short of 8 reps a set. The T2 job is clean 8s, so week 6 is 240 × 8 × 3, not heavier."
              : "GZCLP's T2 deadlift: the second, lighter pull of the week (Friday is the heavy one). You did 225 × 8, 8, 8 on Nov 16, all three sets clean, then 230 × 8 × 3 in week 4, 235 in week 5 and 240 in week 6.") +
            " Keep it submaximal: you felt a head rush on heavy pulls on Dec 11, so breathe at the bottom of every rep, keep the neck neutral, and leave 2 reps in the tank, since you paddle tonight. Reset every rep: bar over mid-foot, lats tight, push the floor away. All 3 sets at 8 → +5 lb next week. If the back goes over 3/10, stop and tell me."),
      },
      {
        name: "Seated DB Shoulder Press", hevyTitle: "Shoulder Press (Dumbbell)", tier: "T2", restSeconds: 120,
        weeks: [1, 2, 3, 5],
        rx: (w) => {
          const db = w >= 6 ? 45 : 50;
          return { sets: acc(w), reps: 8, repsLabel: "8–10", weightLb: db, loadLabel: `${db}s` };
        },
        cue: (w) => w >= 6
          ? "Bench at 80–90°, back on the pad, elbows slightly forward. You went light with 35s × 8, 8, 8 on Dec 14 after the shoulder twinge (50s × 8, 8, 8 on Nov 30 before the tweak). 45s this week as the step back up: pain-free 3 × 10 → 50s. Stop the set if the shoulder pinches."
          : "Bench at 80–90°, back on the pad, elbows slightly forward. You did 45s × 9, 9, 9 on Nov 16, 50s × 6, 7, 7 on Nov 23, then 50s × 8, 8, 8 on Nov 30. Stay at 50s and build all 3 sets to 10 before going up to 55s.",
      },
      {
        name: "Half-Kneeling Landmine Press", hevyTitle: "Single Arm Landmine Press (Barbell)", tier: "T2", restSeconds: 90,
        weeks: [6, 7],
        primer: [WALL_SLIDE, PUSH_UP_PLUS],
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–10 / side", weightLb: null, loadLabel: "bar + 10 lb, pick on the day" }),
        cue: "Replaces the seated DB press for now: on Dec 21 you said the left shoulder blade comes out (wings) when you press overhead. The landmine path goes up and forward, which trains the serratus without the full overhead position where it wings. Half-kneeling, same-side knee down, glute squeezed, ribs down. Press up and out and finish by reaching the bar forward so the shoulder blade wraps around the ribs. Left side first, and match the right to the left's reps. Watch the left blade: if it pops out, end the set there. If it keeps winging after a few weeks, or you get pain, numbness or weakness, see a physio.",
      },
      {
        name: "Nautilus Rear Delt Fly", hevyTitle: "Nautilus Rear Delt Fly", tier: "T3", restSeconds: 0, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 50, loadLabel: "50 lb" }),
        cue: "Superset with the pushdown: fly, then straight into the pushdown, rest 60 s. Lead with the elbows, no shrugging. You did 50 × 9, 9, 9 (Nov 30), then 40 × 14 and 50 × 11, 10 on Dec 14. Stay at 50 and build every set to 12 before adding weight.",
      },
      {
        name: "Triceps Pushdown", hevyTitle: "Triceps Pushdown", tier: "T3", restSeconds: 60, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 50, loadLabel: "50 lb" }),
        cue: "Cable pushdown, superset with the rear delt fly. Elbows pinned to the sides, full lockout, 2 s down. You did 50 × 9, 8, 8 (Nov 30), then 50 × 12, 10, 6 on Dec 14. Stay at 50 and build every set to 12 before adding weight. Stop the set if the elbow goes over 3/10.",
      },
      ...FOREARM_FINISHER,
    ],
  },
  {
    key: "Wed", offset: 2, title: "Paused bench · Squat · Incline", paddle: true, minutes: 70, repeatsWeekly: false,
    note: (w) => warmupNote(gymWarmup("Wed", w)),
    warmup: (w) => gymWarmup("Wed", w),
    exercises: [
      ...SHOULDER_REHAB,
      {
        name: "Paused Bench Press", hevyTitle: "Paused Bench Press (Barbell)", tier: "T2", restSeconds: 120, weeks: [1, 2, 3, 5, 6, 7],
        rx: (w) => ladderRx(PAUSED_BENCH, w),
        ramp: (w) => barRamp(PAUSED_BENCH[w - 1][2]),
        cue: (w) =>
          testWeekCue(w,
            w === 4
              ? `Shoulder recovery week: 3 × 5 at 135 with a still 1 s pause. The pause makes the bottom position the hardest, so keep it smooth and stop the set if the shoulder pinches. ${SHOULDER_PRESS_SETUP}`
            : w >= 5
              ? (w === 5
              ? "Monday's bench on Dec 14 was cut short by a minor shoulder twinge, so at your call this stays at last week's bench weight: 4 × 5 at 155 (you did 155 × 5, 5 on Dec 11). Still 1 s pause, no bounce. If the shoulder pinches, end the exercise there. All 4 sets at 5 → +5 lb next week (160)."
              : "You did 180 × 5, 5, 5, 4 on Dec 16, 25 lb over the plan, but the last set was a rep short and the pauses were not held well. So 180 repeats as 4 × 5 and this week the pause is the job: touch, hold a dead-still 1 s count with no sink or bounce, then press. Only reps with a real pause count. All 4 sets at 5 with clean pauses → +5 lb (185).")
            : "Back on Wednesday at your request, since the 225 attempt on Nov 13 stalled near the end of the rep. Touch the chest, hold a still 1 s pause, then press: no bounce, same bar path every rep. You did 165 × 5, 5, 5, 4 on Nov 18, so 165 repeats until all 4 sets hit 5, then +5 lb. Stop if the elbow goes over 3/10."),
      },
      {
        name: "Back Squat", hevyTitle: "Squat (Barbell)", tier: "T1", restSeconds: 150,
        rx: (w) => ladderRx(SQUAT, w),
        ramp: (w) => barRamp(SQUAT[w - 1][2]),
        cue: (w) =>
          testWeekCue(w,
            (SHOULDER_REHAB_WEEKS.includes(w) ? "Shoulder: take a wider grip on the bar so the sore shoulder isn't cranked back, or use the safety squat bar if the gym has one. " : "") +
            (w === SHOULDER_WEEK ? "Deload week: 3 × 5 at 185, easy and fast. Wednesday's bench was pushed back, so squat is the main lift today. " : "") +
            "The week's only squat day, so this is the main squat effort. No squat was logged on Nov 18 (barbell lunges 95 × 8 × 4 instead), so it starts at 200 as planned. Before that: 215 × 3, 3, 3, 3, 6 on Nov 2 and 185 × 8, 8, 8 on Nov 11. If you swapped because something hurt, tell me and I will rework the lower-body days. Brace into the belt before every rep, hit depth, drive up. Leave 1–2 in the tank since you paddle tonight. All 5 sets at 5 → +5 lb; a missed set repeats the load."),
      },
      {
        name: "Smith Incline Press", hevyTitle: "Incline Bench Press (Smith Machine)", tier: "T2", restSeconds: 90,
        weeks: [1, 2, 3, 5, 6, 7],
        rx: (w) => {
          const v = 110;
          return { sets: acc(w), reps: 8, repsLabel: "8–10", weightLb: v, loadLabel: `${v} lb` };
        },
        cue: "Upper chest, a different angle from flat bench. You did 110 × 8, 6, 4 on Dec 16, after the paused bench. Stay at 110 until all 3 sets hit 8, then build to 10 before adding 5 lb. The incline machine is a fine swap.",
      },
      {
        name: "Single-Arm Triceps Pushdown (Cable)", hevyTitle: "Single Arm Triceps Pushdown (Cable)", tier: "T3", restSeconds: 60,
        rx: (w) => ({ sets: acc(w), reps: 6, repsLabel: "6–10 / arm", weightLb: 25, loadLabel: "25 lb" }),
        cue: "Replaces the overhead DB extension, which you swapped out on Nov 18 and Nov 25. Elbow pinned to the side, full lockout, 2 s down. You did 25 × 8, 6, 6 on Dec 16. Stay at 25 until all 3 sets hit 8, then build to 10. Stop the set if the elbow goes over 3/10.",
      },
      {
        name: "Seated Leg Curl", hevyTitle: "Seated Leg Curl (Machine)", tier: "T3", restSeconds: 75,
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–10", weightLb: 120, loadLabel: "120 lb" }),
        cue: "Hamstrings and knee health. 2 s squeeze, slow return. You did 120 × 7, 7, 7 on Nov 9. Build all 3 sets to 10 before going up.",
      },
      ...FOREARM_FINISHER,
    ],
  },
  {
    key: "Thu", offset: 3, title: "Home mobility + elbow", paddle: false, minutes: 40, repeatsWeekly: true,
    note: () => "Start with bird dog and dead bug (1 set each, 6 per side) to wake up the trunk, then an elephant walk for the hamstrings. You need a mat, a strap or towel, and a light DB or band. A foam roller is optional.",
    warmup: () => THU_WARMUP,
    exercises: [
      { ...BAND_EXTERNAL_ROTATION, weeks: [1, 2, 3, 4] },
      {
        name: "Isometric Wrist Extension", hevyTitle: "Isometric Wrist Extension", tier: "ELBOW", restSeconds: 0,
        rx: fixed({ sets: 3, seconds: 45, weightLb: null, loadLabel: "light DB or band" }),
        cue: "Forearm on thigh, palm down. Hold a DB or press up into a band, hard but ≤3/10 pain. Alternate with the next exercise instead of resting.",
      },
      {
        name: "Isometric Wrist Flexion", hevyTitle: "Isometric Wrist Flexion", tier: "ELBOW", restSeconds: 30,
        rx: fixed({ sets: 3, seconds: 45, weightLb: null, loadLabel: "light DB or band" }),
        cue: "Same setup with the palm up.",
      },
      {
        name: "Wrist Extensor + Flexor Stretch", hevyTitle: "Wrist Extensor & Flexor Stretch", tier: "ELBOW", restSeconds: 0,
        rx: fixed({ sets: 3, seconds: 30, repsLabel: "30 s each", weightLb: null, loadLabel: "" }),
        cue: "Arm straight. Gently bend the wrist down, then up, with the other hand.",
      },
      {
        name: "Half-Kneeling Hip Flexor Stretch", hevyTitle: "Half-Kneeling Hip Flexor Stretch", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, seconds: 60, repsLabel: "60 s / side", weightLb: null, loadLabel: "" }),
        cue: "Squeeze the back-leg glute and tuck the pelvis. Undoes the time sitting in the boat.",
      },
      {
        name: "Supine Hamstring Strap Stretch", hevyTitle: "Supine Hamstring Strap Stretch", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, seconds: 60, repsLabel: "60 s / side", weightLb: null, loadLabel: "" }),
        cue: "Keep the other leg flat on the floor.",
      },
      {
        name: "90/90 Hip Hold", hevyTitle: "90/90 Hip Hold", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, seconds: 60, repsLabel: "60 s / side", weightLb: null, loadLabel: "" }),
        cue: "Sit tall, lean over the front shin.",
      },
      {
        name: "Open Book T-Spine Rotation", hevyTitle: "Open Book Rotation", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, reps: 8, repsLabel: "8 / side, 3 s hold", weightLb: null, loadLabel: "" }),
        cue: "Lying on your side, knees stacked. Rotate the top arm open. This is paddle rotation.",
      },
      {
        name: "Doorway Pec Stretch", hevyTitle: "Doorway Pec Stretch", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, seconds: 60, repsLabel: "60 s / side", weightLb: null, loadLabel: "" }),
        cue: "Elbow at shoulder height. Counters the bench and paddling posture.",
      },
      {
        name: "Lat Stretch (hands on a chair, hips back)", hevyTitle: "Lat Stretch", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, seconds: 60, weightLb: null, loadLabel: "" }),
        cue: "Overhead range for pull-ups and the bench arch.",
      },
      {
        name: "Knee-to-Wall Ankle Stretch", hevyTitle: "Knee-to-Wall Ankle Stretch", tier: "MOBILITY", restSeconds: 0,
        rx: fixed({ sets: 2, seconds: 60, repsLabel: "60 s / side", weightLb: null, loadLabel: "" }),
        cue: "Heel down, knee over the toes. Squat depth.",
      },
    ],
  },
  {
    key: "Fri", offset: 4, offsetByWeek: { 3: 5 }, title: "Bench heavy · Deadlift heavy · Pull-up volume", paddle: false, minutes: 75, repeatsWeekly: false,
    note: (w) => warmupNote(gymWarmup("Fri", w)),
    warmup: (w) => gymWarmup("Fri", w),
    exercises: [
      ...SHOULDER_REHAB,
      {
        name: "Bench Press · heavy", hevyTitle: "Bench Press (Barbell)", tier: "T1", restSeconds: 150,
        rx: (w) =>
          isTest(w)
            ? { sets: 1, reps: 3, repsLabel: "3RM test", weightLb: null, loadLabel: "work up to a heavy 3" }
            : ladderRx(BENCH_HEAVY, w, true),
        ramp: (w) => (isTest(w) ? BENCH_TEST_RAMP : barRamp(BENCH_HEAVY[w - 1][2])),
        cue: (w) =>
          isTest(w)
            ? "3RM test: do the pull-up AMRAP first if you can, then work up to the heaviest triple you can lock out. Bar, 135 × 5, 165 × 3, 180 × 1, then attempts at 195, 200 and 205, with 210 only if 205 moved fast. Stop at a true grind. No failed attempts. Your 185 × 5 estimates a triple near 195, and 170 × 8 at about RPE 8 (two reps left) near 205, so 205 is the target. Log every set."
            : testWeekCue(w,
            w === 4
              ? `Deload week: 3 × 8 at 105, no AMRAP, and only if Monday's 95 felt fine; otherwise 95 again. Wednesday's bench was pushed back, so this is the week's second press. Stop at the first pinch. ${SHOULDER_PRESS_SETUP}`
            : w === 5
              ? "205 × 3, 3, 3, then a last set of 3+ at 205 (stop with a clean rep left). On Dec 5 you did 205 × 3 once, then 195 × 3, 3, 3, 5; now every set is at 205. Usual warm-up, no pyramid. Feet planted, glutes on the bench."
            : w >= 5
              ? `Back on the original ladder after the week 4 deload: 5 × 5+ at ${w === 5 ? 195 : 200}. You did 185 × 5 × 5 on Nov 27 and 205 × 3 on Dec 5 (e1RM about 225). Last set AMRAP, 1 clean rep left. Every set at 5+ → +5 lb; AMRAP of 8+ → an extra +5. A missed set repeats the load. Feet planted, glutes on the bench.`
            : w === 1
              ? "Heavy day, now 5s instead of 3s for more volume. 175 is about 82% of the 210–215 you think your max is (225 was missed on Nov 13), and your last heavy sets were 185 × 3 × 5 on Nov 6. Last set AMRAP, 1 clean rep left. Every set at 5+ → +5 lb; AMRAP of 8+ → an extra +5. A missed set repeats the load."
              : "You did 185 × 4, 4, 4, 4, 4 on Nov 20, then 185 × 5 × 5 on Nov 27 (e1RM 216), every set at target, so +5 lb now. Last set AMRAP, 1 clean rep left. Every set at 5+ → +5 lb; AMRAP of 8+ → an extra +5. A missed set repeats the load. Feet planted, glutes on the bench."),
      },
      {
        name: "Deadlift · heavy", hevyTitle: "Deadlift (Barbell)", tier: "T1", restSeconds: 150, weeks: [1, 2, 4, 5, 6, 7],
        rx: (w) => ladderRx(DEADLIFT_HEAVY, w, w < 4),
        ramp: (w) => dlRamp(DEADLIFT_HEAVY[w - 1][2]),
        cue: (w) =>
          testWeekCue(w,
            w === 1
              ? "GZCLP T1. You did 275 × 3, 2, 2 on Nov 6 (missed reps, e1RM 302) and 225 × 6, 7, 8 on Nov 13, so the ladder restarts at 255 and climbs 10, then 5 a week. Reset every rep: bar over mid-foot, lats tight, push the floor away. Last set AMRAP, 1 clean rep left. A set under 3 repeats the load."
              : w >= 5
              ? `Submaximal on purpose: on Dec 11 you pulled 275 × 3, then 295 × 3, 3, 2 (past your Nov 6 best of 275 × 3) and felt a head rush up the neck. ${w === 5 ? "275" : "285"} for 5 × 3, no AMRAP, every rep with a rep or two left. Set the bar down and take a breath at the bottom of every rep, brace, and keep the neck neutral with your gaze on the floor a few feet ahead. Don't hold your breath across reps. If a pull brings a sudden, severe headache, stop and get it checked the same day.`
              : w >= 4
              ? "You did 255 × 5, 5 on Dec 5 after the bench test, two sets of 5 instead of 5 × 3. You're not sure whether bench or deadlift tweaked the shoulder, so week 4 is a deload at 225 for 3 × 3, then 265 and 270. Use straps if gripping the bar pulls on the shoulder, keep the lats tight without shrugging. Last set AMRAP, 1 clean rep left. If the shoulder goes over 3/10, stop."
              : "No heavy deadlift was logged on Nov 20, and you did 255 × 5, 5 on Nov 27 (e1RM 297, but only 2 of 5 sets), so 255 repeats in week 3. Last heavy sets: 275 × 3, 2, 2 on Nov 6, and 225 × 8, 8, 8 on Nov 16 (Monday volume). Reset every rep: bar over mid-foot, lats tight, push the floor away. Last set AMRAP, 1 clean rep left. Every set at 3+ → next step; a set under 3 repeats the load. If something hurt, tell me and I will change the plan."),
      },
      {
        name: "Pull-up · volume", hevyTitle: "Pull Up", tier: "T2", restSeconds: 90, weeks: [1, 2, 3, 4, 7],
        rx: (w) => {
          if (isTest(w)) return { sets: 1, repsLabel: "max (test)", weightLb: 0, loadLabel: "BW" };
          const v = PULLUP_VOLUME[w - 1];
          return { sets: v.sets, reps: v.size, repsLabel: w === SHOULDER_WEEK ? `${v.size}, no max set` : `${v.size}, set 1 max`, weightLb: 0, loadLabel: `BW · ${v.total} reps total` };
        },
        primer: [SCAP_PULLUP],
        cue: (w) => {
          if (isTest(w))
            return "Pull-up AMRAP test: one all-out set after scapular pull-ups, before the bench 3RM if you can. Do it first, before anything else on the day. Dead hang at the bottom, chin over the bar, no kipping. Best recent sets: 18 (Nov 20) and 14 (Aug 5). Log the number. Best recent: 18 (Nov 20) and 17 (Nov 27), so aim for 17–19 and stop at the first rep you can't finish clean.";
          const v = PULLUP_VOLUME[w - 1];
          if (w === SHOULDER_WEEK)
            return `Deload week: no max set. Sets of ${v.size} to ${v.total} reps total, full dead hang, smooth reps. If hanging or pulling hurts the outside of the shoulder over 3/10, stop and do lat pulldowns at a weight that doesn't. You did 21 in the Dec 5 AMRAP test, a new best.`;
          return `Training for the AMRAP test (Armstrong / 7 Weeks to 50 style). Set 1 is a max set: dead hang, chin over the bar, stop when form breaks. Then sets of ${v.size} with 90 s rest (take a full 2 min after the max set) until you reach ${v.total} reps in total, max set included; log however many sets that takes. If a set falls short of ${v.size}, finish the total in smaller sets. You did 18, 8, 5, 4, 4, 3 on Nov 20 (42 reps) and 17, 6, 5, 5, 5, 3, 5 on Nov 27 (46 reps against 45).`;
        },
      },
      {
        name: "Weighted Pull-up · volume", hevyTitle: "Pull Up (Weighted)", tier: "T2", restSeconds: 90, weeks: [5, 6],
        rx: (w) => {
          const v = w === 5 ? 25 : 30;
          return { sets: 4, reps: 8, repsLabel: "8", weightLb: v, loadLabel: `+${v} lb` };
        },
        primer: [SCAP_PULLUP],
        cue: (w) => `Replaces the bodyweight pull-up volume from week 5 on, at your request. You did +25 × 8, 8, 8 on Dec 11. ${w === 5 ? "4 × 8 at +25" : "4 × 8 at +30"}: dead hang, chin over the bar, smooth reps, 90 s rest. Every set at 8 → +5 lb next week. Lighter and higher-rep than Sunday's heavy sets.`,
      },
      {
        name: "45° Back Extension", hevyTitle: "Back Extension (Weighted Hyperextension)", tier: "T3", restSeconds: 0, superset: "A", weeks: [1, 2, 4, 5, 6, 7],
        rx: (w) => (w === 5 || w === 6
          ? { sets: acc(w), reps: 8, repsLabel: "8–10", weightLb: 105, loadLabel: "105 lb" }
          : { sets: acc(w), reps: 8, repsLabel: "8–10", weightLb: 95, loadLabel: "95 lb" }),
        cue: (w) => w === 5 || w === 6
          ? "Superset with the hammer curl, rest 60 s. Hinge at the hips with a neutral spine and a 2 s hold at the top. You did 105 × 8, 8, 8 on Dec 11. Build to 3 × 10 at 105 before adding weight. If the session is past 75 min, this pair is the first to go."
          : "Superset with the hammer curl: back extension, then straight into the curl, rest 60 s. Hinge at the hips with a neutral spine and a 2 s hold at the top. You did 90 × 10, 10, 10 on Nov 20, then 95 × 8, 8, 8 on Nov 27. Build to 3 × 10 at 95 before adding weight. If the session is past 75 min, this pair is the first to go.",
      },
      {
        name: "Hammer Curl", hevyTitle: "Hammer Curl (Dumbbell)", tier: "T3", restSeconds: 60, superset: "A", weeks: [1, 2, 4, 5, 6, 7],
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–12", weightLb: 25, loadLabel: "25s" }),
        cue: "Superset with the back extension. Back to 25s: 30 × 5, 5 on Nov 13 was a grind, and heavy hammer curls have flared the elbow before. Slow 3 s lowering, no swinging. You did 25 × 9, 9, 9 on Nov 20, then 25 × 10, 10, 10 on Nov 27. Build all 3 sets to 12 at 25s before trying 30s again. Stop the set if the elbow goes over 3/10.",
      },
      ...FOREARM_FINISHER,
    ],
  },
  {
    key: "Sun", offset: 6, offsetByWeek: { 3: 5 }, title: "Weighted pull-up · Rows · Shoulders · Core", paddle: false, minutes: 70, repeatsWeekly: false,
    note: (w) => warmupNote(gymWarmup("Sun", w)),
    warmup: (w) => gymWarmup("Sun", w),
    exercises: [
      ...SHOULDER_REHAB,
      {
        name: "Weighted Pull-up", hevyTitle: "Pull Up (Weighted)", tier: "T1", restSeconds: 120,
        rx: (w) => {
          const r = ladderRx(PULLUP_HEAVY, w, true, belt);
          return w === SHOULDER_WEEK ? { ...r, repsLabel: `${r.reps}+` } : r;
        },
        ramp: () => pullUpRamp(),
        primer: [SCAP_PULLUP],
        cue: (w) =>
          testWeekCue(w,
            w === 4
              ? "GZCLP T1, coming out of the deload: 5 × 3+ at +65, 2.5 lb over your +62.5 × 4 work. Last set AMRAP with 1 clean rep left. Every set at 3+ → +2.5 lb next Sunday (small steps, since the load is a small part of the total with bodyweight). Miss a set → stay at this weight and switch to 6 × 2+, then 10 × 1+; after that, test a 5RM and restart 5 × 3+ at 85% of it. Your best is +70 × 3 (Aug 10). Dead hang, chin clearly over, stop at 3/10 shoulder pain."
            : w >= 5
              ? `GZCLP T1: 5 × 3+ at +${w === 5 ? "67.5" : "70"} if every set hit 3 last Sunday, last set AMRAP with 1 clean rep left. If last Sunday missed, stay at that weight and do the next stage: 6 × 2+, then 10 × 1+, then test a 5RM and restart 5 × 3+ at 85% of it. Scapular pull-ups first. Dead hang, chin clearly over.`
            : w === 1
              ? "Your #2 lift. You did +60 × 3, 3, 3, 3, 3 on Nov 15, all five sets, so +65 now. Scapular pull-ups first. Dead hang, shoulders down first, chin clearly over. Last set AMRAP, 1 clean rep left. Every set at 3+ → +5; a miss repeats. Your Aug 10 best is +70 × 3."
              : "You did +62.5 × 4 × 5 on Nov 29 (after +65 × 3, 3, 2 on Nov 22). Rep range 4–5, one step a week: the target is on the plan, last set AMRAP. Every set at the top of the range → next week is the next step (reps first, then +2.5 lb with the reps back at 4). A miss repeats the week. Scapular pull-ups first. Dead hang, shoulders down first, chin clearly over. Your Aug 10 best is +70 × 3."),
      },
      {
        name: "Chest-Supported Row (Nautilus Upper Back Row)", hevyTitle: "Nautilus Upper Back Row", tier: "T2", restSeconds: 0, superset: "A",
        rx: (w) => (w >= 5 ? { sets: acc(w), reps: 6, repsLabel: "6–10", weightLb: 150, loadLabel: "150 lb" } : { sets: acc(w), reps: 6, repsLabel: "6–10", weightLb: 140, loadLabel: "140 lb" }),
        cue: "Superset with the single-arm row: upper back row, then straight into the single-arm row, rest 90 s. Chest on the pad so the lower back rests before Monday. You did 140 × 8, 8, 8 on Nov 29, then went up to 150 × 6, 6, 6 on Dec 13. Stay at 150 and build all 3 sets to 10, then add weight.",
      },
      {
        name: "Single-Arm Cable Row", hevyTitle: "Single Arm Cable Row", tier: "T3", restSeconds: 90, superset: "A",
        rx: (w) => ({ sets: acc(w), reps: 8, repsLabel: "8–10 / arm", weightLb: w >= 5 ? 82 : 71, loadLabel: w >= 5 ? "82 lb" : "71 lb" }),
        cue: "Superset with the upper back row. Reach long, then pull the elbow to the hip without twisting. You did 66 × 10, 10, 10 on Nov 29, then 82 × 6, 6, 8 on Dec 13. Stay at 82 and build every set to 8, then 10, before the next jump. The single-arm machine row (120 × 8, 8 on Nov 8) is a fine swap.",
      },
      {
        name: "DB Lateral Raise", hevyTitle: "Lateral Raise (Dumbbell)", tier: "T3", restSeconds: 0, superset: "B",
        weeks: [1, 2, 3, 5, 6, 7],
        rx: (w) => {
          const db = 20;
          return { sets: acc(w), reps: 10, repsLabel: "10–15", weightLb: db, loadLabel: `${db}s` };
        },
        cue: "Superset with the pec fly: raise, then straight into the fly, rest 60 s. You did 20s × 11, 11, 11 on Nov 22, then 12, 12, 12 on Nov 29. Build to 15 before going up. Drop to 15s if form breaks.",
      },
      {
        name: "Pec Fly", hevyTitle: "Nautilus Pec Fly", tier: "T3", restSeconds: 60, superset: "B",
        weeks: [1, 2, 3, 5, 6, 7],
        rx: (w) => ({ sets: acc(w), reps: 10, repsLabel: "10–12", weightLb: 50, loadLabel: "50 lb" }),
        cue: "Takes the place of an incline press: chest work that leaves the triceps and elbow fresh for Monday's bench volume, the next day. Slight elbow bend, 1 s squeeze, stop the stretch before the shoulder feels pulled. You did 50 × 8, 8, 10 on Oct 23. Build to 12, then 55.",
      },
      {
        name: "Decline Sit-up + Press", hevyTitle: "Decline Crunch (Weighted)", tier: "CORE", restSeconds: 0, superset: "C",
        rx: (w) => ({ sets: acc(w), reps: 10, repsLabel: "10–12", weightLb: 45, loadLabel: "45 lb plate" }),
        cue: (w) => w === SHOULDER_WEEK
          ? "Deload week: hold the plate on the chest and skip the overhead press at the top. Sit up under control. Superset with the cable push-pull."
          : "Superset with the cable push-pull. Hold the plate on the chest, sit up under control, then press it overhead at the top. You did 45 × 11, 11, 11 on Nov 22. Build to 12 at 45.",
      },
      {
        name: "Cable Push Pull", hevyTitle: "Cable Push Pull", tier: "CORE", restSeconds: 60, superset: "C",
        rx: (w) => ({ sets: acc(w), reps: 10, weightLb: 20, loadLabel: "20 lb" }),
        cue: "Superset with the decline sit-up. Stay braced and turn from the trunk with control, the paddle pattern. You did 20 × 8, 8, 8 on Nov 15. Build to 10, then 25.",
      },
      ...FOREARM_FINISHER,
    ],
  },
];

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
  { title: "Isometric Wrist Extension", type: "duration", primary_muscle_group: "forearms", equipment: "dumbbell" },
  { title: "Isometric Wrist Flexion", type: "duration", primary_muscle_group: "forearms", equipment: "dumbbell" },
  { title: "Wrist Extensor & Flexor Stretch", type: "duration", primary_muscle_group: "forearms", equipment: "none" },
  { title: "Half-Kneeling Hip Flexor Stretch", type: "duration", primary_muscle_group: "quadriceps", equipment: "none" },
  { title: "Supine Hamstring Strap Stretch", type: "duration", primary_muscle_group: "hamstrings", equipment: "other" },
  { title: "90/90 Hip Hold", type: "duration", primary_muscle_group: "glutes", equipment: "none" },
  { title: "Open Book Rotation", type: "reps_only", primary_muscle_group: "upper_back", equipment: "none" },
  { title: "Doorway Pec Stretch", type: "duration", primary_muscle_group: "chest", equipment: "none" },
  { title: "Lat Stretch", type: "duration", primary_muscle_group: "lats", equipment: "none" },
  { title: "Knee-to-Wall Ankle Stretch", type: "duration", primary_muscle_group: "calves", equipment: "none" },
  { title: "World's Greatest Stretch", type: "reps_only", primary_muscle_group: "full_body", equipment: "none" },
  { title: "Pigeon Pose", type: "duration", primary_muscle_group: "glutes", equipment: "none" },
  { title: "Deep Squat Hold", type: "duration", primary_muscle_group: "quadriceps", equipment: "none" },
  { title: "Inchworm", type: "reps_only", primary_muscle_group: "full_body", equipment: "none" },
  { title: "Band External Rotation", type: "reps_only", primary_muscle_group: "shoulders", equipment: "resistance_band" },
  { title: "Serratus Wall Slide", type: "reps_only", primary_muscle_group: "shoulders", equipment: "none" },
  { title: "Push Up Plus", type: "reps_only", primary_muscle_group: "shoulders", equipment: "none" },
];

// ---------------------------------------------------------------------------
// Display helpers (shared by the page and the Hevy notes)
// ---------------------------------------------------------------------------

export function schemeLabel(p: Prescription): string {
  const reps = p.repsLabel ?? (p.seconds ? `${p.seconds} s` : p.meters ? `${p.meters} m` : String(p.reps ?? ""));
  return `${p.sets} × ${reps}`;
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
  const date = new Date(Date.UTC(y, m - 1, d + (week - 1) * 7 + (day.offsetByWeek?.[week] ?? day.offset)));
  return date.toISOString().slice(0, 10);
}

/** Which program week a calendar date (YYYY-MM-DD) falls in: 0 before the start, 7 after the end. */
export function weekForDate(isoDate: string): number {
  const start = Date.parse(`${PROGRAM_START}T00:00:00Z`);
  const days = Math.floor((Date.parse(`${isoDate}T00:00:00Z`) - start) / 86_400_000);
  if (days < 0) return 0;
  return Math.min(PROGRAM_WEEKS + 1, Math.floor(days / 7) + 1);
}

export function hevyRoutineTitle(week: number, day: ProgramDay): string {
  return day.repeatsWeekly
    ? `${ROUTINE_PREFIX} ${day.key} · ${day.title}`
    : `${ROUTINE_PREFIX} W${week} ${day.key} · ${day.title}`;
}

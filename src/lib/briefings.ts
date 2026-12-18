// Per-session performance briefings for the current block (Regressive
// Underload), written by the healfy-update skill after each sync (see
// .claude/skills/healfy-update). Keyed by sessionKey(week, day), e.g. "W3-Mon".
// The program page shows the briefing under the day's check mark. The
// Comeback Block's briefings are in src/lib/archive/comebackBriefings.ts.

export type BriefingVerdict = "ahead" | "on-plan" | "mixed" | "behind";

export type Briefing = {
  /** Date the briefing was written (YYYY-MM-DD). */
  date: string;
  verdict: BriefingVerdict;
  /** One or two sentences: how the session went overall. */
  summary: string;
  /** Per-lift detail: sets vs prescription, AMRAPs, estimated 1RM vs expected, notes, swaps. */
  highlights: string[];
};

export const BRIEFINGS: Record<string, Briefing> = {
  "W5-Mon": {
    date: "2026-12-18",
    verdict: "behind",
    summary:
      "84 minutes, 19 over the cap. A minor shoulder twinge cut the bench short and the DB press went light; the deadlift was heavier than planned but well short on reps.",
    highlights: [
      "Bench volume: 175 × 8, 7 against 4 × 8 at 180, then 135 × 10, 8, 8 after the shoulder twinge. The second set was a rep short, so week 6 repeats 175 × 8 × 4 instead of climbing to 185.",
      "Deadlift volume: 255 × 6, 3, 4 against 3 × 8 at 235. Heavier than planned, but far from 8s. The T2 job is clean 8s, so week 6 stays 240 × 8 × 3.",
      "DB shoulder press: 35s × 8, 8, 8 against 50s, kept light for the shoulder. Week 6 steps back up to 45s.",
      "Rear delt fly 40 × 14, then 50 × 11, 10, and pushdown 50 × 12, 10, 6: both stay at 50 and build to 12.",
    ],
  },
  "W4-Sun": {
    date: "2026-12-18",
    verdict: "on-plan",
    summary: "65 minutes. Weighted pull-ups back at +65 with every set hit, and both rows went heavier than planned.",
    highlights: [
      "Weighted pull-up: +65 × 3, 3, 3, 3, 4 against GZCLP 5 × 3+ at +65. Every set hit 3, so week 5 Sunday is +67.5.",
      "Upper back row 150 × 6, 6, 6 (planned 140) and single-arm cable row 82 × 6, 6, 8 (planned 71). The plan now starts from what you lifted: 150 and 82 from week 5, building reps.",
      "Machine crunch and weighted Russian twist were done in place of the decline sit-up and cable push-pull, and seated incline curls 25 × 5 × 3 were added. The plan keeps its core work for now.",
    ],
  },
  "W4-Fri": {
    date: "2026-12-18",
    verdict: "ahead",
    summary: "71 minutes. Meant as a deload, but bench and deadlift both went well over the plan, and the deadlift brought a head rush.",
    highlights: [
      "Bench: 135 × 5, then 155 × 5, 5, against the deload 3 × 8 at 105, with the shoulder feeling good.",
      "Deadlift: 275 × 3, then 295 × 3, 3, 2 against 3 × 3 at 225, past your Nov 6 best of 275 × 3. You felt a head rush up the neck, so weeks 5–6 stay submaximal at 275 and 285 with no AMRAP.",
      "Weighted pull-up +25 × 8, 8, 8 replaced the bodyweight volume at your request; from week 5 it is 4 × 8 at +25.",
      "Hammer curl 30s × 7, 7, 7 against 25s for 8–12. Heavy hammer curls have flared the elbow before, so the plan stays at 25s.",
    ],
  },
  "W5-Wed": {
    date: "2026-12-16",
    verdict: "mixed",
    summary:
      "87 minutes, 12 over the cap. Paused bench went 25 lb over the plan, but the last set came up a rep short and you said the pauses were not well executed; the incline faded set to set.",
    highlights: [
      "Paused bench: 180 × 5, 5, 5, 4 against 4 × 5 at 155. Heavier than planned, but one rep short on the last set and, by your own account, the pauses were loose. A miss repeats the load, so week 6 is 180 × 5 × 4 again with strict 1 s pauses rather than 185 × 4 × 4: a clean 180 with real pauses is worth more than a heavier set of touch-and-go reps.",
      "Back squat: not logged. Bulgarian split squat 75 × 6, 8, 8 was done instead. Squat stays a placeholder while the groin is managed.",
      "Smith incline: 110 × 8, 6, 4 against 3 × 8–10. Only the first set hit 8, so 110 repeats next week, as you asked.",
      "Single-arm pushdown: 25 × 8, 6, 6. Stays at 25 next week, as you asked, building to 8 on every set.",
      "Pec fly 50 × 10 × 3 was added as the pushdown superset; the seated leg curl was not logged.",
    ],
  },
  "W2-Sun": {
    date: "2026-11-30",
    verdict: "mixed",
    summary:
      "78 minutes, 3 over the cap. Every set was done, but the weighted pull-up was 2.5 lb under the programmed +65 and the estimate is behind the curve.",
    highlights: [
      "Weighted pull-up: +62.5 × 4 × 5 against 5 × 3+ at +65. All five sets hit 4 (e1RM 70.8 against an expected 77, 6 lb behind). Four reps at 62.5 is about a 65 for 3, so the load holds at +62.5 and the reps build (5 sets of 4+, +2.5 lb only once all 5 sets reach 5). The Hevy routine showed 62.5 × 4+ that day, not the program's +65 × 3+.",
      "Upper back row 140 × 8, 8, 8 (e1RM 177) against 3 × 6–10: 8 on every set, so it stays at 140 and builds to 10.",
      "Single-arm cable row 66 × 10, 10, 10 hit the top of the range, so it goes to 71. Lateral raise 20s × 12, 12, 12 and the seated incline curl 20s × 9 × 3 stay and add reps.",
      "Hanging knee raise (12, 7, 8) and oblique scrunch were added and the pec fly and decline sit-up were not logged. The plan keeps its core work for now.",
    ],
  },
  "W3-Mon": {
    date: "2026-11-30",
    verdict: "ahead",
    summary:
      "84 minutes, 9 over the cap. Bench was 5 lb over the plan with every rep there, and the DB press and accessories all hit their reps.",
    highlights: [
      "Bench volume: 170 × 8 × 4 against 4 × 8 at 165. That is 5 lb over the plan with every rep (e1RM 215.3). It matches Friday's 185 × 5 (e1RM 215.8), so 170 is your real 8-rep load and the 165 was a week behind. It stays 4 × 8 all block: 175 in week 4 and 180 in week 5 if every set hits 8.",
      "Deadlift volume: not logged again (machine hip thrust 140 × 10 × 3 was done). That is the second Monday without it, so week 4 repeats 230.",
      "DB shoulder press 50s × 8, 8, 8 hit the bottom of 8–10 on every set. It stays at 50s and builds to 10 before going to 55s.",
      "Rear delt fly 50 × 9, 9, 9 and pushdown 50 × 9, 8, 8 stay at 50 and add reps.",
    ],
  },
  "W2-Wed": {
    date: "2026-11-27",
    verdict: "mixed",
    summary:
      "84 minutes, 9 over the cap. Paused bench was clean and the squat was the heaviest of the block, but only two of the five squat sets were logged.",
    highlights: [
      "Paused bench: 170 × 5 × 4 against 4 × 5 at 170, every set at target (e1RM 198). It goes up 5 lb: 175 in week 3.",
      "Squat: 225 × 5, 5 against 5 × 5 at 200. That is 25 lb over the plan, but two sets instead of five. The e1RM of 262.5 is 23 lb above the expected 239. Missing sets mean no advance, so 225 repeats as a full 5 × 5 in week 3, then 230 and 235.",
      "Smith incline 110 × 7, 7, 7 against 3 × 8–10 at 100: 10 lb heavier than planned and a rep under the range. It stays at 110 until all three sets hit 8.",
      "Triceps: the cable single-arm pushdown (25 × 6, 6, 6) replaced the overhead DB extension for the second week running, so it takes the slot for the rest of the block. The leg curl was dropped again, and a pec fly (50 × 8 × 3) was added.",
    ],
  },
  "W2-Fri": {
    date: "2026-11-27",
    verdict: "mixed",
    summary:
      "109 minutes, 34 over the cap. Bench was clean and the pull-up total was hit, but the heavy deadlift was two sets of five instead of five sets.",
    highlights: [
      "Bench heavy: 185 × 5 × 5 against 5 × 5+ at 185, every set at target, AMRAP 5 (e1RM 215.8 against an expected 210, +5.8). It goes to 190 in week 3.",
      "Deadlift heavy: 255 × 5, 5 against 5 × 3+ at 255. Two sets at the right load with 5 reps each (e1RM 297.5, +6 on the expected 291.5), but three sets missing, so 255 repeats in week 3 and then 265, 270.",
      "Pull-up volume: 17, 6, 5, 5, 5, 3, 5 is 46 reps against a total of 45. The sets after the max fell to 3–6 against 6, the same pattern as last week (18, 8, 5, 4, 4, 3). Rest is now 90 s, with 2 min after the max set. Planned totals stay.",
      "Back extension 95 × 8, 8, 8 and hammer curl 25 × 10, 10, 10 stay at their loads and add reps. A 66 s dead hang was added after the pull-ups.",
    ],
  },
  "W1-Wed": {
    date: "2026-11-24",
    verdict: "mixed",
    summary:
      "The session ran 86 minutes, 11 over the cap. Paused bench replaced close-grip and went well, but no squat was logged: barbell lunges stood in for it.",
    highlights: [
      "Bench: paused bench 165 × 5, 5, 5, 4 in place of close-grip 4 × 6 at 140. It is 25 lb over the planned load with one rep short on the last set, so 165 repeats in week 2. Wednesday is now paused bench for the rest of the block, as you asked.",
      "Squat: not logged. You did barbell lunges 95 × 8 × 4 instead. A main-lift swap is not changed automatically, so squat stays programmed and its ladder holds at 200 for week 2.",
      "Smith incline 100 × 8, 8, 8 against 3 × 8–10 at 100: on plan. It stays at 100 until all three sets hit 10.",
      "The DB overhead triceps extension became the cable single-arm pushdown (20 × 10, 25 × 10, 25 × 6) and the leg curl was dropped. Hip adduction (40 × 10, 12, 10) and hip abduction (90 × 12, then 110 × 12, 12) were added. All first-time changes with no note, so the plan keeps its accessories. The hip work is unplanned and is part of why the session ran long.",
    ],
  },
  "W1-Fri": {
    date: "2026-11-24",
    verdict: "mixed",
    summary:
      "74 minutes. Bench went 10 lb over the plan but every set was a rep short, the heavy deadlift was skipped, and the pull-up max set was a new best at 18.",
    highlights: [
      "Bench heavy: 185 × 4, 4, 4, 4, 4 against 5 × 5+ at 175. The e1RM is 209.7 against an expected 204.2 (+5.5), so you are ahead of the curve, but all five sets missed 5, so 185 repeats in week 2. The ladder then goes 190, 190, 195.",
      "Deadlift heavy: not logged (the session was marked skipped). A skipped lift never advances the ladder, so week 2 starts at 255 and the later weeks shift one step.",
      "Pull-up volume: 18, 8, 5, 4, 4, 3, which is 42 reps against a total of 40. The 18 is a new best (14 on Aug 5), but the sets after it fell to 3–5 against 6. Planned totals stay, and you finish a total in smaller sets if sets of 6 stop being possible.",
      "Back extension 90 × 10, 10, 10 hit the top of the range, so it goes to 95. Hammer curl 25 × 9, 9, 9 stays at 25s while it builds to 12.",
    ],
  },
  "W1-Sun": {
    date: "2026-11-24",
    verdict: "mixed",
    summary:
      "64 minutes. The weighted pull-up fell just short of the plan, while the rows and the other accessories were at or above it.",
    highlights: [
      "Weighted pull-up: +65 × 3, 3, 2 then +62.5 × 3, 3 against 5 × 3+ at +65. One set of 2 and two sets dropped to 62.5, so +65 repeats in week 2. The e1RM is 71.5, exactly the expected 71.5.",
      "Upper back row 140 × 6, 6, 6 (e1RM 168) against 3 × 8–12 at 130: 10 lb over the plan but below 8 reps. It stays at 140 and the range is now 6–10.",
      "Single-arm cable row 66 × 8, 8, 8, lateral raise 20s × 11, 11, 11 and decline sit-up 45 × 11, 11, 11 were all inside their ranges, so they stay and add reps.",
      "The pec fly and the cable push-pull were not logged. A seated incline curl (20s × 9, 8, 8) and weighted Russian twists (10 × 6 × 3) were added. First time for each, so the plan stays.",
    ],
  },
  "W2-Mon": {
    date: "2026-11-24",
    verdict: "mixed",
    summary:
      "79 minutes, 4 over the cap, with unplanned hip work. Bench beat the plan, but no deadlift was logged.",
    highlights: [
      "Bench volume: 160 × 8 × 5 against 5 × 8 at 155. That is 5 lb over the plan with every rep there (e1RM 202.7), so the ladder now climbs from 160: 4 × 8 at 165, 5 × 8 at 165, 5 × 8 at 170.",
      "Deadlift volume: not logged. Machine hip thrust 140 × 8 × 3 was done instead. Week 3 repeats 230 rather than advancing to 235.",
      "DB shoulder press 50s × 6, 7, 7 against 3 × 8–10 at 45s: 5 lb heavier than planned and below the range, so it stays at 50s until all three sets hit 8.",
      "Rear delt fly and triceps: you did the Nautilus rear delt fly (50 × 7 × 3) and the cable pushdown (50 × 7 × 3) for the second week running, so they replace the cable fly and the machine extension for the rest of the block.",
      "Hip adduction (40 × 10, 12) and hip abduction (110 × 10, 12) were added again. They are unplanned, and they and the hip thrust are what pushed the session past 75 minutes.",
    ],
  },
  "W1-Mon": {
    date: "2026-11-16",
    verdict: "ahead",
    summary:
      "A clean first session of the block in 68 minutes: every bench and deadlift set hit 8, and bench went up at 155 instead of the planned 150. Both superset accessories were swapped for machine moves done heavier for fewer reps.",
    highlights: [
      "Bench volume: 155 × 8, 8, 8, 8 against 4 × 8 at 150, so 5 lb over the plan with every rep there (e1RM 196). Next week is 5 × 8 at 155: Monday adds a set before it adds weight, and the ladder now climbs from 155 (160 in weeks 3–4, 165 in week 5).",
      "Deadlift volume: 225 × 8, 8, 8, exactly the plan (e1RM 285), up from 225 × 6, 7, 8 on Nov 13. Next week 230 × 8 × 3 as planned.",
      "DB shoulder press: 45s × 9, 9, 9 against 3 × 8–10. Inside the range but not at the top, so it stays at 45s next week. All three sets at 10 moves it to 50s.",
      "Rear delt: the cable reverse fly (10 lb × 12–15) was swapped for the Nautilus rear delt fly at 50 × 6, 6, 6. That is a first swap with no note, so the plan keeps the cable fly for now.",
      "Triceps: the Nautilus extension (60 × 10–12) was swapped for the cable pushdown at 45 × 8, then 50 × 6, 6. Again a first swap with no note, so the plan stays. No elbow pain was logged.",
      "No notes were logged on any exercise. Hevy's \"update routine\" prompt was accepted at the end, which overwrote this routine with the logged sets, so the plan-vs-done view for this day shows the logged numbers as the plan.",
    ],
  },
};

// Manual log of changes to the current block (Regressive Underload), newest
// first. Each entry says what moved and which logged sets it was based on. The
// Comeback Block's log is in src/lib/archive/comebackLog.ts.

export type ProgramLogEntry = { date: string; title: string; changes: string[] };

export const PROGRAM_LOG: ProgramLogEntry[] = [
  {
    date: "2026-12-21",
    title: "Left shoulder blade winging on overhead press",
    changes: [
      "Monday's seated DB press is swapped for a half-kneeling single-arm landmine press in weeks 6 and 7 (3 × 8–10 / side, 2 sets in the test week), after you said the left shoulder blade comes out when you press overhead. The landmine path goes up and forward, which trains the serratus without the overhead position where it wings.",
      "Serratus wall slides (2 × 10) and push-up plus (1 × 10) go in right before it.",
      "If the winging keeps up after a few weeks, or comes with pain, numbness or weakness, get it checked by a physio.",
    ],
  },
  {
    date: "2026-12-18",
    title: "After Week 5 Mon, before Week 5 Fri",
    changes: [
      "Week 6 Monday bench: 175 × 8, 7 on Dec 14 (planned 180) was a set short, so week 6 repeats 175 × 8 × 4 instead of 185.",
      "Week 6 Monday deadlift stays 240 × 8 × 3: 255 × 6, 3, 4 on Dec 14 was heavier than planned but well short of 8s.",
      "Week 6 DB press is 45s, a step back up from the 35s × 8, 8, 8 you used on Dec 14 for the shoulder.",
      "Sunday rows start from what you lifted on Dec 13: upper back row 150 (150 × 6, 6, 6) and single-arm cable row 82 (82 × 6, 6, 8), from week 5.",
      "Hevy brought in line with the plan: week 5 Fri bench 195 (it still showed 170 with shoulder rehab), week 5 Sun lateral raises 20s, and week 6 Mon, Fri and Sun without the old rehab block.",
    ],
  },
  {
    date: "2026-12-16",
    title: "After Week 5 Wed",
    changes: [
      "Paused bench: 180 × 5, 5, 5, 4 on Dec 16 (planned 155), last set a rep short and the pauses loose. Week 6 repeats 180 × 5 × 4 with strict 1 s pauses instead of 185 × 4 × 4. Clean sets there → 185.",
      "Smith incline stays at 110 (110 × 8, 6, 4 on Dec 16) and the single-arm pushdown stays at 25 (25 × 8, 6, 6), at your call.",
      "Week 6 Wednesday in Hevy: the leftover shoulder-rehab face pull block was removed, since rehab ended in week 4.",
    ],
  },
  {
    date: "2026-12-13",
    title: "Weighted pull-ups back",
    changes: [
      "You said the shoulder is fine, so Sunday Dec 13 goes weighted again instead of bodyweight 3 × 5.",
      "Sunday weighted pull-ups now follow GZCLP T1 rules exactly: 5 × 3+ (last set AMRAP), +2.5 lb after every Sunday where all sets hit 3. +65 on Dec 13, then +67.5 and +70. On a miss the weight stays and the scheme steps to 6 × 2+, then 10 × 1+, then a 5RM test and a restart at 85% of it.",
      "Friday weighted pull-ups stay the T2: 4 × 8 at +25, then +30.",
      "Logged +65 × 3, 3, 3, 3, 4 on Dec 13, every set hit, so week 5 Sunday is +67.5 (Hevy updated, week 6 set to +70).",
    ],
  },
  {
    date: "2026-11-30",
    title: "Dec 5 test day",
    changes: [
      "Saturday Dec 5 is the test: bodyweight pull-up AMRAP first, then the bench 3RM. It replaces Friday's heavy bench and pull-up volume, and Friday Dec 4 is a rest day.",
      "Friday and Sunday are done as one day on Dec 5, after the test: the Sunday session (weighted pull-up, rows, shoulders, core) follows the test. The heavy deadlift, back extension and hammer curl are dropped that day.",
      "Bench 3RM attempts: warm up 135 × 5, 165 × 3, 180 × 1, then 195, 200 and 205 (the target), with 210 only if 205 moved fast. Your 185 × 5 estimates a triple near 195, and you called 170 × 8 × 4 about RPE 8, which points near 205.",
    ],
  },
  {
    date: "2026-11-30",
    title: "Deload removed, block extended to week 7",
    changes: [
      "The week 6 deload is gone. Week 6 (Dec 21–27) is a normal build week: Monday bench 4 × 8 at 185, paused bench 4 × 5 at 185, Friday bench 5 × 5+ at 200, pull-up total 65, weighted pull-up 5 × 5 at +65.",
      "The block is now 7 weeks, Nov 16 – Jan 3, 2027. Week 7 (Dec 28 – Jan 3) is the test week: Friday is the pull-up AMRAP and the bench 3RM, with a work-up to a heavy triple. Monday, Wednesday and Sunday are light.",
      "You deload the week after the block, a week off. The Dec 5 test is dropped in favour of the test week.",
      "Squat and deadlift stay in the program at their old ladders, but you are not doing them because of the groin injury, so those loads are placeholders.",
    ],
  },
  {
    date: "2026-11-30",
    title: "After Week 2 Sun and Week 3 Mon",
    changes: [
      "Monday bench is a fixed 4 × 8 for the rest of the block, with one rule: every set at 8 → +5 lb next week, otherwise repeat. 170 × 8 × 4 on Nov 30 was clean, so week 4 is 175 and week 5 is 180. The 'add a set, then add weight' pattern is gone.",
      "Sunday weighted pull-up moves to double progression, since the weekly jumps broke your form: +62.5 × 4 × 5 on Nov 29, so it runs a 4–5 rep range, one step a week: week 3 5 × 4 at 62.5, week 4 5 × 5 at 62.5, week 5 5 × 4 at 65, week 6 5 × 5 at 65. The load moves 2.5 lb every second week and only after every set hit the top.",
      "DB press stays at 50s (50s × 8, 8, 8 on Nov 30) until all sets hit 10. Rear delt fly and pushdown stay at 50 (50 × 9, 9, 9 and 9, 8, 8).",
      "Upper back row stays at 140 (140 × 8 × 3 on Nov 29). Single-arm cable row to 71 (66 × 10 × 3). Lateral raise stays at 20s (12 × 3).",
      "Monday deadlift was not logged for the second week (hip thrust instead), so 230 repeats in week 4. Sessions ran 78 and 84 minutes.",
    ],
  },
  {
    date: "2026-11-27",
    title: "After Week 2 Wed and Fri",
    changes: [
      "Paused bench: 170 × 5 × 4 on Nov 25, every set, so week 3 is 4 × 5 at 175, week 4 at 175 and week 5 at 180.",
      "Squat: 225 × 5, 5 on Nov 25 (2 of 5 sets, 25 lb over the plan). 225 repeats as a full 5 × 5 in week 3, then 230 and 235.",
      "Friday bench heavy: 185 × 5 × 5 on Nov 27, every set, so week 3 is 190 as already planned.",
      "Friday deadlift: 255 × 5, 5 on Nov 27 (2 of 5 sets). 255 repeats in week 3, then 265 and 270.",
      "Friday pull-ups keep the planned totals (17, 6, 5, 5, 5, 3, 5 is 46 on Nov 27). Rest goes from 60 s to 90 s, with 2 min after the max set, since the sets after a max kept falling to 3–5.",
      "Smith incline to 110 (110 × 7, 7, 7 on Nov 25). Back extension stays at 95 and hammer curl at 25s to add reps.",
      "The overhead DB triceps extension is replaced by the cable single-arm pushdown at 25 lb, after you swapped to it on Nov 18 and Nov 25. The leg curl no longer pairs with it.",
      "Sessions ran 84 minutes on Wednesday and 109 on Friday. The leg curl has been dropped twice with no replacement and is waiting on your answer.",
    ],
  },
  {
    date: "2026-11-24",
    title: "After Week 1 Wed, Fri, Sun and Week 2 Mon",
    changes: [
      "Wednesday goes back to paused bench, at your request, replacing close-grip. It is 4 × 5 at 165 (165 × 5, 5, 5, 4 on Nov 18), then 170, 170, 175, with a 145 deload.",
      "Monday bench rebased to 160 (160 × 8 × 5 on Nov 23, 155 × 8 × 4 on Nov 16): 4 × 8 at 165 in week 3, 5 × 8 at 165 in week 4, 5 × 8 at 170 in week 5.",
      "Friday bench heavy repeats 185 in week 2 (185 × 4 × 5 on Nov 20, a rep short on every set), then 190, 190, 195.",
      "Not logged, so the ladders hold: squat stays at 200 in week 2 (lunges on Nov 18), Friday deadlift at 255 in week 2 (skipped Nov 20) and Monday deadlift at 230 in week 3 (nothing on Nov 23). Later weeks shift one step. The plan keeps these lifts until you say why they were swapped.",
      "Sunday weighted pull-up repeats +65 in week 2 (+65 × 3, 3, 2 then +62.5 × 3, 3 on Nov 22), then +70, +75, +75.",
      "Friday pull-ups keep their planned totals. 18, 8, 5, 4, 4, 3 on Nov 20 gave 42 reps and a new best max set of 18.",
      "Accessories: DB press to 50s (50s × 6, 7, 7 on Nov 23). Back extension to 95 (90 × 10, 10, 10 on Nov 20). Upper back row to 140 with a 6–10 range (140 × 6, 6, 6 on Nov 22). Hammer curl, single-arm row, lateral raise, decline sit-up and Smith incline stay and add reps.",
      "Rear delt fly and triceps extension replaced by the Nautilus rear delt fly (50 lb) and the cable pushdown (50 lb), both 3 × 8–12, after you swapped to them on Nov 16 and Nov 23.",
      "Unplanned hip work (adduction, abduction, machine hip thrust) appeared on Nov 18 and Nov 23 and sessions ran 86 and 79 minutes. Not programmed yet.",
    ],
  },
  {
    date: "2026-11-16",
    title: "After Week 1 Mon",
    changes: [
      "Monday bench: 155 × 8, 8, 8, 8 on Nov 16 (planned 4 × 8 at 150). The ladder now climbs from 155: week 2 is 5 × 8 at 155, week 3 4 × 8 at 160, week 4 5 × 8 at 160, week 5 5 × 8 at 165. Week 6 deload unchanged at 3 × 5 at 135.",
      "Monday deadlift: 225 × 8, 8, 8 on Nov 16, on plan. Week 2 stays 230 × 8 × 3. Cue updated to the latest sets.",
      "DB shoulder press: 45s × 9, 9, 9 on Nov 16, short of the top of 8–10, so it stays at 45s. The report suggested 50s, but this is a rep-range move: it goes up after all three sets hit 10.",
      "Rear delt fly (cable 10 lb) and triceps extension (Nautilus 60 lb) were swapped once, with no note, for the Nautilus rear delt fly (50 × 6, 6, 6) and the cable pushdown (45 × 8, 50 × 6, 6). The plan is unchanged for now.",
    ],
  },
  {
    date: "2026-11-15",
    title: "Regressive Underload built from the end of the Comeback Block",
    changes: [
      "New 6-week volume block, Nov 16 – Dec 27. Weeks 1–5 build, mostly by adding sets rather than weight. Week 6 (Christmas week) is a deload, with a bodyweight pull-up max test on Friday.",
      "Bench: Monday volume 5 × 8 (4 × 8 in week 1) at 150, from 150 × 8, 8, 8 on Nov 2. Wednesday is close-grip bench 4 × 6 at 140, replacing paused bench. Friday heavy is 5 × 5+ at 175 (about 82% of a 210–215 max, since 225 was missed on Nov 13).",
      "Deadlift now twice a week, as in GZCLP's T1/T2 split: Monday 3 × 8 at 225 (from 225 × 6, 7, 8 on Nov 13), Friday 5 × 3+ at 255. That resets below 275 × 3, 2, 2 on Nov 6, which missed reps.",
      "Squat once a week, on Wednesday: 5 × 5 at 200. Recent sets were 215 × 3, 3, 3, 3, 6 on Nov 2 and 185 × 8, 8, 8 on Nov 11.",
      "Friday pull-ups train for the AMRAP test: one max set, then sets of 6–7 to a rep total of 40 / 45 / 50 / 55 / 60, the method used by Armstrong and 7 Weeks to 50 Pull-Ups. Best recent sets were BW × 12 (Oct 30) and 14 (Aug 5).",
      "Sunday weighted pull-up 5 × 3+ starts at +65, since all five sets hit 3 at +60 on Nov 15.",
      "Sunday incline bench replaced by a pec fly at 50 lb (50 × 8, 8, 10 on Oct 23). It lands the day before Monday's bench volume.",
      "Gym elbow work (wrist curls, forearm rotation) removed: it was skipped in most sessions. The Thursday home elbow routine stays. Hammer curl is back to 25s (30 × 5, 5 on Nov 13 was a grind).",
      "Accessory starting loads: DB press 45s, cable rear delt fly 10, Nautilus triceps extension 60, Smith incline 100, leg curl 120, back extension 90, upper back row 130, single-arm cable row 66, lateral raise 20s, decline crunch 45, cable push-pull 20.",
    ],
  },
];

// Manual log of changes to the current block (Paddling Season), newest first.
// Each entry says what moved and which logged sets it was based on. Earlier
// blocks' logs are in src/lib/archive.

export type ProgramLogEntry = { date: string; title: string; changes: string[] };

export const PROGRAM_LOG: ProgramLogEntry[] = [
  {
    date: "2026-12-29",
    title: "Paddling Season built around the new week",
    changes: [
      "New 6-week block, Jan 4 – Feb 14: easy run Monday, Afterburn Tuesday, main perg Wednesday, gym Thursday, easy perg Friday, team practice Saturday, gym Sunday.",
      "All lifts run on GZCLP. Heavy bench and weighted pull-ups are the Sunday T1s, bench in 10s and bench pull are the Tuesday T2s, and the deadlift is the Thursday T1.",
      "Heavy bench starts at 195 for 5 × 3+ (195 × 3, 3, 3, 5 on Dec 5, 209 × 2, 2, 2, 3 on Dec 25). Volume bench starts at 155 for 3 × 10 (176 × 6 × 4 on Dec 29).",
      "Weighted pull-up continues at +67.5 after +65 × 3, 3, 3, 3, 4 on Dec 13, still 2.5 lb at a time.",
      "Deadlift restarts at 235 and climbs 10 lb a week to 285, with no all-out sets after the head rush at 295 on Dec 11.",
      "Bulgarian split squat at 75 (75 × 6, 8, 8 on Dec 16) takes the squat slot because of the groin.",
      "Weeks 1–2 ease in: 20-minute runs, two sets on the accessories, two reps left on every set.",
    ],
  },
];

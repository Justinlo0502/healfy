// Maps logged Hevy workouts back to sessions of the current block. The push
// script titles every routine "<prefix> W<week> <Day> · …", and Hevy keeps the
// routine title when a workout is logged, so the title is the link between the
// plan and what was done. The prefix is ROUTINE_PREFIX ("PS"); earlier blocks
// used "RU" (Regressive Underload) and "CB" (Comeback Block).

import { GYM_DAYS, PROGRAM_WEEKS, ROUTINE_PREFIX, type DayKey } from "@/lib/program";

export type SessionRef = { week: number; day: DayKey };

const GYM_TITLE = new RegExp(`^${ROUTINE_PREFIX} W(\\d+) (${GYM_DAYS.map((d) => d.key).join("|")})\\b`);

export const sessionKey = (week: number, day: DayKey) => `W${week}-${day}`;

/** Which program session a logged workout belongs to, or null if it is not part of the block. */
export function sessionOf(title: string): SessionRef | null {
  const gym = GYM_TITLE.exec(title);
  if (!gym) return null;
  const week = Number(gym[1]);
  return week >= 1 && week <= PROGRAM_WEEKS ? { week, day: gym[2] as DayKey } : null;
}

/** Keys (see sessionKey) of every session that has a logged workout. */
export function completedSessions(workouts: { title: string }[]): Set<string> {
  const done = new Set<string>();
  for (const w of workouts) {
    const ref = sessionOf(w.title);
    if (ref) done.add(sessionKey(ref.week, ref.day));
  }
  return done;
}

// Pure game rules. The approved numbers are in the Phase 1 design doc.
import { addDays, daysBetween, weekOf } from './dates.ts';

export const XP = { exercise: 10, dailyQuest: 50, microQuest: 20, hidden: 10, boss: 50 };
export const POINTS_PER_LEVEL = 3;

/** Going from level n to n+1 costs 100 × n XP. */
export function levelFor(xp: number) {
  let level = 1;
  let left = xp;
  while (left >= 100 * level) left -= 100 * level++;
  return { level, into: left, need: 100 * level };
}

export const RANKS = [
  { id: 'E', days: 0 }, { id: 'D', days: 10 }, { id: 'C', days: 25 },
  { id: 'B', days: 40 }, { id: 'A', days: 60 }, { id: 'S', days: 80 },
] as const;

/** Rank depends on active days only, so a missed day can never lower it. */
export function rankFor(activeDays: number) {
  const i = RANKS.findLastIndex((r) => activeDays >= r.days);
  return { rank: RANKS[i].id, next: RANKS[i + 1] ?? null };
}

/**
 * Streak rules: one free shield per week covers a missed day. A missed day without a shield only pauses the streak;
 * one recovery quest closes the gap. The count starts over only after 7 days in a row with nothing done.
 * XP, rank and skills are never touched.
 */
export function streakFor(activeDates: string[], recoveryDates: string[], today: string) {
  const active = new Set(activeDates);
  const recovered = new Set(recoveryDates);
  const first = [...active].sort()[0];
  let current = 0;
  let missedInRow = 0;
  let gap = false;
  const shieldUsed = new Set<string>();
  if (first) {
    for (let d = first; d <= today; d = addDays(d, 1)) {
      if (recovered.has(d)) gap = false;
      if (active.has(d)) {
        current++;
        missedInRow = 0;
      } else if (d !== today) {
        missedInRow++;
        if (!shieldUsed.has(weekOf(d))) shieldUsed.add(weekOf(d));
        else if (!recovered.has(d)) gap = true;
        if (missedInRow >= 7) {
          current = 0;
          gap = false;
        }
      }
    }
  }
  return { current, shieldsLeft: shieldUsed.has(weekOf(today)) ? 0 : 1, needsRecovery: gap && current > 0 };
}

export type StatId = 'STR' | 'MOB' | 'END' | 'DSC';
export type Feel = 'easy' | 'right' | 'hard' | 'painful';
export type ExerciseResult = { type: 'mobility' | 'strength' | 'motor-control'; feel: Feel; holdSec: number };

/** XP for one exercise. Painful earns nothing, so training through pain never pays. */
export const exerciseXp = (feel: Feel) => (feel === 'painful' ? 0 : XP.exercise);

/** Stats earned by doing. ALN is not here on purpose: it only comes from measurements. */
export function statsFor(results: ExerciseResult[], activeDays: number, walkMinutes: number, spent: Record<StatId, number>) {
  const ok = results.filter((r) => r.feel !== 'painful');
  return {
    STR: 1 + ok.filter((r) => r.type !== 'mobility').length + spent.STR,
    MOB: 1 + ok.filter((r) => r.type === 'mobility').length + spent.MOB,
    END: 1 + ok.filter((r) => r.holdSec >= 20).length + Math.floor(walkMinutes / 10) + spent.END,
    DSC: 1 + activeDays + spent.DSC,
  };
}

export const unspentPoints = (level: number, spent: Record<StatId, number>) =>
  (level - 1) * POINTS_PER_LEVEL - Object.values(spent).reduce((a, b) => a + b, 0);

export type SessionKind = 'full' | 'micro' | 'gentle' | 'dungeon' | 'recovery' | 'hidden' | 'walk';
type Done = { date: string; kind: SessionKind };

const isMain = (k: SessionKind) => k === 'full' || k === 'gentle' || k === 'dungeon';

/** Full sessions 3-4 times a week with a rest day between; a 5-minute micro-quest on the other days. */
export function kindForToday(sessions: Done[], today: string, maintenance: boolean): 'full' | 'micro' {
  const main = sessions.filter((s) => isMain(s.kind) && s.date < today).map((s) => s.date).sort();
  const last = main.at(-1);
  if (!last) return 'full';
  if (main.filter((d) => weekOf(d) === weekOf(today)).length >= (maintenance ? 3 : 4)) return 'micro';
  return daysBetween(last, today) >= (maintenance ? 3 : 2) ? 'full' : 'micro';
}

/** Main sessions this week against the plan. */
export const adherence = (sessions: Done[], today: string, maintenance: boolean) => ({
  done: new Set(sessions.filter((s) => isMain(s.kind) && weekOf(s.date) === weekOf(today)).map((s) => s.date)).size,
  planned: maintenance ? 2 : 3,
});

/** Weekly dungeon: opens on day 7, 14, 21... Stays shut while pain in the last week was above 3/10. */
export function dungeonState(day: number, dungeonDays: number[], worstPain7: number) {
  const gate = Math.floor(day / 7) * 7;
  if (gate === 0) return { state: 'locked' as const, opensDay: 7 };
  if (dungeonDays.some((d) => d >= gate)) return { state: 'done' as const, opensDay: gate + 7 };
  return worstPain7 > 3 ? { state: 'resting' as const, opensDay: gate } : { state: 'open' as const, opensDay: gate };
}

export const RETEST_DAYS = [1, 14, 28, 42, 56, 70, 84, 90];
export const BOSS_DAYS = [28, 56, 90];

/** The re-test that is waiting, or null. A late re-test stays open, it never expires. */
export function retestDue(day: number, testDays: number[]): { day: number; boss: boolean } | null {
  const due = RETEST_DAYS.findLast((d) => d <= day);
  if (due === undefined || testDays.some((t) => t >= due)) return null;
  const boss = BOSS_DAYS.some((b) => b <= day && !testDays.some((t) => t >= b));
  return { day: due, boss };
}

/** A chest drops by chance after a cleared quest, and always after 4 quests without one. */
export const chestDrops = (dryQuests: number, random: number) => dryQuests >= 4 || random < 0.35;

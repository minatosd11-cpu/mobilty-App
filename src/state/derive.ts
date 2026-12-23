// Turns the stored rows into the player's current state. Pure, so the whole game can be tested without a phone.
import type { Snapshot } from '../db/db';
import { addDays, dayNumber, daysBetween, localDate } from '../game/dates.ts';
import {
  adherence, dungeonState, kindForToday, levelFor, rankFor, retestDue, statsFor, streakFor, unspentPoints,
} from '../game/rules.ts';
import { alignmentStat, bossResult, type Metric } from '../measure/measure.ts';

export function derive(s: Snapshot, today: string, metrics: Metric[]) {
  const start = s.profile.startDate ?? today;
  const day = dayNumber(start, today);
  const maintenance = day > 90;
  const dayOf = (date: string) => daysBetween(start, date) + 1;

  // A day counts when at least one exercise was finished without pain, or a walk was logged.
  const activeDates = [
    ...new Set([
      ...s.exercises.filter((e) => e.feel !== 'painful').map((e) => e.date),
      ...s.sessions.filter((x) => x.kind === 'walk').map((x) => x.date),
    ]),
  ].sort();
  const walkMinutes = s.sessions.filter((x) => x.kind === 'walk').reduce((n, x) => n + x.minutes, 0);

  const painScores = [
    ...s.pain.map((p) => ({ date: localDate(new Date(p.loggedAt)), score: p.score })),
    ...s.sessions.filter((x) => x.painBefore !== null).map((x) => ({ date: x.date, score: x.painBefore! })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const worstPain = (days: number) => Math.max(0, ...painScores.filter((p) => p.date > addDays(today, -days)).map((p) => p.score));

  const { level, into, need } = levelFor(s.xp);
  const main = kindForToday(s.sessions, today, maintenance);
  const doneToday = s.sessions.filter((x) => x.date === today).map((x) => x.kind);
  const mainDone = doneToday.some((k) => k === 'full' || k === 'gentle' || k === 'dungeon');
  const testDays = [...new Set(s.measurements.filter((m) => m.date >= start).map((m) => dayOf(m.date)))];
  const aln = alignmentStat(metrics, s.measurements);
  const testDates = [...new Set(s.measurements.map((m) => m.date))];
  const bossesDown = testDates.filter((d) => bossResult(metrics, s.measurements, d).defeated).length;

  const titles = new Set<string>();
  if (activeDates.length >= 1) titles.add('awakened');
  if (activeDates.length >= 10) titles.add('steady');
  if (activeDates.length >= 30) titles.add('unbroken');
  if (s.sessions.some((x) => x.kind === 'dungeon')) titles.add('gatekeeper');
  if (alignmentStat(metrics.filter((m) => m.id === 'cva'), s.measurements) > 0) titles.add('stood-tall');
  if (aln >= 5) titles.add('aligned');
  if (bossesDown > 0) titles.add('boss');
  if (s.sessions.some((x) => x.kind === 'recovery')) titles.add('returner');
  if (s.exercises.some((e) => e.feel === 'painful')) titles.add('listener');
  if (day >= 90 || s.settings.cycle > 1) titles.add('ninety');

  return {
    today, start, day, maintenance, activeDates, painScores, worstPain,
    level, xpInto: into, xpNeed: need,
    unspent: unspentPoints(level, s.settings.spent),
    ...rankFor(activeDates.length),
    streak: streakFor(activeDates, s.sessions.filter((x) => x.kind === 'recovery').map((x) => x.date), today),
    stats: { ...statsFor(s.exercises, activeDates.length, walkMinutes, s.settings.spent), ALN: aln },
    main, mainDone, doneToday,
    adherence: adherence(s.sessions, today, maintenance),
    dungeon: dungeonState(day, s.sessions.filter((x) => x.kind === 'dungeon' && x.date >= start).map((x) => dayOf(x.date)), worstPain(7)),
    retest: retestDue(day, testDays),
    jobChangeOpen: day >= 45 && s.settings.classId === null,
    steps: Object.fromEntries(s.skills.map((k) => [k.skillId, k.step])) as Record<string, number>,
    turn: s.sessions.filter((x) => x.kind !== 'walk').length,
    lastTraining: s.sessions.findLast((x) => x.kind !== 'walk' && x.date < today) ?? null,
    titles,
  };
}
export type Player = ReturnType<typeof derive>;

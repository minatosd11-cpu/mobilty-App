// Builds sessions from the JSON content. Pure functions.
import { daysBetween } from '../game/dates.ts';
import type { Feel, SessionKind } from '../game/rules.ts';

export type Evidence = 'strong' | 'moderate' | 'expert-consensus';
export type Exercise = {
  id: string;
  name: string;
  targets: string[];
  muscles: string[];
  type: 'mobility' | 'strength' | 'motor-control';
  dose: { sets: number; reps?: number; holdSec?: number; restSec: number; perSide?: boolean };
  cues: string[];
  commonMistakes: string[];
  regression: { id?: string; text: string };
  progression: { id?: string; text: string };
  contraindications: string[];
  equipment: string[];
  evidenceTag: Evidence;
  evidenceNote: string;
  source: string;
  animationId: string;
};
export type Program = {
  id: string;
  name: string;
  mobility: string[]; // exercise ids
  strength: string[]; // skill ids
  habitCues: string[];
  microQuest: string[]; // exercise or skill ids
  metrics: string[];
  dailyWalk?: boolean;
};
export type Skill = { id: string; name: string; levels: string[] };
export type Content = { exercises: Exercise[]; programs: Program[]; skills: Skill[] };
export type Steps = Record<string, number>;
export type Item = { exerciseId: string; skillId?: string; sets: number; reps?: number; holdSec?: number; restSec: number; perSide: boolean };

/** Every skill level has two steps: the normal dose, then one more set. Then comes the next exercise. */
export const maxStep = (s: Skill) => s.levels.length * 2 - 1;
export const levelOf = (step: number) => Math.floor(step / 2);

export function itemFor(c: Content, id: string, steps: Steps): Item {
  const skill = c.skills.find((s) => s.id === id);
  const step = skill ? (steps[id] ?? 0) : 0;
  const ex = c.exercises.find((e) => e.id === (skill ? skill.levels[levelOf(step)] : id))!;
  const { sets, reps, holdSec, restSec, perSide } = ex.dose;
  return { exerciseId: ex.id, skillId: skill?.id, sets: sets + (step % 2), reps, holdSec, restSec, perSide: !!perSide };
}

/** Takes turns between the chosen programs, starting further along each list every session. */
function pick(lists: string[][], count: number, turn: number): string[] {
  const out: string[] = [];
  const perList = Math.ceil(count / lists.length);
  const turned = lists.map((l) => l.map((_, i) => l[(i + turn * perList) % l.length]));
  for (let i = 0; out.length < count && i < Math.max(...lists.map((l) => l.length)); i++)
    for (const l of turned) if (l[i] && !out.includes(l[i]) && out.length < count) out.push(l[i]);
  return out;
}

const SETUP_SEC = 20;
/** Rough length in minutes. repSec gives the seconds one repetition of an animation takes. */
export function minutesFor(items: Item[], repSec: (exerciseId: string) => number): number {
  const sec = items.reduce((t, i) => {
    const work = (i.holdSec ?? i.reps! * repSec(i.exerciseId)) * (i.perSide ? 2 : 1);
    return t + SETUP_SEC + i.sets * work + (i.sets - 1) * i.restSec;
  }, 0);
  return Math.round(sec / 60);
}

export type ClassId = 'iron-spine' | 'wind-walker' | 'stone-sentinel';

export function buildSession(
  c: Content,
  kind: Exclude<SessionKind, 'walk'>,
  o: { targets: string[]; steps: Steps; turn: number; classId?: ClassId | null; repSec: (id: string) => number },
): Item[] {
  const programs = c.programs.filter((p) => o.targets.includes(p.id));
  const mobility = programs.map((p) => p.mobility);
  const strength = programs.map((p) => p.strength);
  const item = (id: string) => itemFor(c, id, o.steps);
  const short = (i: Item): Item => ({ ...i, sets: 1 });

  if (kind === 'gentle') return pick(mobility, 4, o.turn).map(item);
  if (kind === 'recovery') return pick(mobility, 2, o.turn).map(item).map(short);
  if (kind === 'hidden') return [{ ...short(item(programs[0].microQuest[0])), perSide: false }];
  if (kind === 'micro') return pick(programs.map((p) => p.microQuest), 3, o.turn).map(item).map(short);

  const hard = kind === 'dungeon';
  const extra = { m: o.classId === 'wind-walker' ? 1 : 0, s: o.classId === 'iron-spine' ? 1 : 0 };
  const moves = pick(mobility, 2 + extra.m, o.turn).map(item);
  let work = pick(strength, (hard ? 6 : 4) + extra.s, o.turn).map(item);
  if (hard) work = work.map((i) => ({ ...i, sets: Math.min(i.sets + 1, 3) }));
  // Stone Sentinel: longer holds, never more than 40 seconds.
  if (o.classId === 'stone-sentinel') work = work.map((i) => (i.holdSec && i.holdSec < 40 ? { ...i, holdSec: Math.min(i.holdSec + 10, 40) } : i));
  // Keep a full session inside 25 minutes (a dungeon inside 35), but never without strength work.
  while (work.length > 2 && minutesFor([...moves, ...work], o.repSec) > (hard ? 35 : 25)) work.pop();
  return [...moves, ...work];
}

export type ExerciseLog = { date: string; exerciseId: string; feel: Feel };

/** Load goes up at most every 2 weeks, only when it feels fine and pain stayed at 3/10 or less. */
export function canStepUp(skill: Skill, step: number, since: string, today: string, logs: ExerciseLog[], worstPain14: number) {
  if (step >= maxStep(skill)) return { ok: false, why: 'Highest level reached.' };
  const mine = logs.filter((l) => l.exerciseId === skill.levels[levelOf(step)] && l.date >= since);
  const last = mine.slice(-4);
  if (daysBetween(since, today) < 14) return { ok: false, why: `${14 - daysBetween(since, today)} more days at this level.` };
  if (worstPain14 > 3) return { ok: false, why: 'Pain was above 3/10 in the last 2 weeks. Stay at this level.' };
  if (last.length < 4) return { ok: false, why: `${4 - last.length} more sessions with this exercise.` };
  if (last.some((l) => l.feel === 'hard' || l.feel === 'painful')) return { ok: false, why: 'The last 4 times must feel easy or right.' };
  return { ok: true, why: '' };
}

/** After a painful set: back to the easier exercise, or to the normal dose of the first one. */
export const stepDown = (step: number) => Math.max(0, (levelOf(step) - 1) * 2);

/** "2 × 30 s each side" */
export const doseText = (i: Pick<Item, 'sets' | 'reps' | 'holdSec' | 'perSide'>) =>
  `${i.sets} × ${i.holdSec ? (i.holdSec >= 120 ? `${i.holdSec / 60} min` : `${i.holdSec} s`) : `${i.reps} reps`}${i.perSide ? ' each side' : ''}`;

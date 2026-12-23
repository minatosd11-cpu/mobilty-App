// Posture maths and comparing results. Pure functions.
import { daysBetween } from '../game/dates.ts';

export type Point = { x: number; y: number }; // pixels, y down
const deg = (r: number) => (r * 180) / Math.PI;
const round = (n: number) => Math.round(n * 10) / 10;

/** Craniovertebral angle: C7 to the ear, against a level line. Higher = head further back. */
export const cva = (ear: Point, c7: Point) => round(deg(Math.atan2(c7.y - ear.y, Math.abs(ear.x - c7.x))));

/** Forward shoulder angle: C7 to the shoulder tip, against an upright line. Lower = shoulders further back. */
export const shoulderAngle = (c7: Point, shoulder: Point, facing: 1 | -1) =>
  round(deg(Math.atan2((shoulder.x - c7.x) * facing, shoulder.y - c7.y)));

/** Slope from the back hip point (PSIS) down to the front one (ASIS). Higher = more forward tilt. */
export const pelvicTilt = (asis: Point, psis: Point) => round(deg(Math.atan2(asis.y - psis.y, Math.abs(asis.x - psis.x))));

export type Metric = {
  id: string;
  name: string;
  unit: string;
  better: 'up' | 'down';
  input: 'photo' | 'number' | 'timer' | 'score' | 'auto';
  alignment: boolean;
  noise: number; // smaller changes are measuring error
  clear: number; // from here a change is very likely real
  band: [number, number] | null;
  how: string[];
  items?: string[];
  itemMax?: number;
  note: string;
  source?: string;
};
export type Measurement = { date: string; metric: string; value: number };

export const gain = (m: Metric, from: number, to: number) => round(m.better === 'up' ? to - from : from - to);

export type Verdict = 'clear' | 'small' | 'same' | 'down';
export function verdict(m: Metric, from: number, to: number): Verdict {
  const g = gain(m, from, to);
  if (g >= m.clear) return 'clear';
  if (g >= m.noise) return 'small';
  return g <= -m.noise ? 'down' : 'same';
}

const series = (all: Measurement[], id: string) => all.filter((x) => x.metric === id).sort((a, b) => a.date.localeCompare(b.date));

/** ALN: one point per noise-sized gain since the first measurement, in alignment metrics only. */
export function alignmentStat(metrics: Metric[], all: Measurement[]): number {
  return metrics
    .filter((m) => m.alignment)
    .reduce((sum, m) => {
      const s = series(all, m.id);
      return s.length < 2 ? sum : sum + Math.max(0, Math.floor(gain(m, s[0].value, s.at(-1)!.value) / m.noise));
    }, 0);
}

/** A boss falls when at least one result beats the previous re-test by more than the measuring error. */
export function bossResult(metrics: Metric[], all: Measurement[], today: string) {
  const rows = metrics.flatMap((m) => {
    const s = series(all, m.id);
    const now = s.findLast((x) => x.date === today);
    const before = s.findLast((x) => x.date < today);
    return now && before ? [{ metric: m, before: before.value, now: now.value, verdict: verdict(m, before.value, now.value) }] : [];
  });
  return { rows, defeated: rows.some((r) => r.verdict === 'clear' || r.verdict === 'small') };
}

/** From day 42: metrics that have not moved since the start get advice, never blame. */
export function stuckMetrics(metrics: Metric[], all: Measurement[], start: string, day: number): Metric[] {
  if (day < 42) return [];
  return metrics.filter((m) => {
    const s = series(all, m.id);
    const last = s.at(-1);
    return s.length > 1 && last && daysBetween(start, last.date) + 1 >= 28 && gain(m, s[0].value, last.value) < m.noise;
  });
}

/** 14 cm, 50°, 3/10. */
export const withUnit = (value: number, unit: string) => `${value}${/^[°/]/.test(unit) ? '' : ' '}${unit}`;

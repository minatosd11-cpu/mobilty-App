import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import type { Snapshot } from '../db/db';
import { addDays } from '../game/dates.ts';
import type { Metric } from '../measure/measure.ts';
import { derive } from './derive.ts';

const metrics: Metric[] = JSON.parse(readFileSync('src/content/metrics.json', 'utf8'));
const START = '2026-03-01';
const day = (n: number) => addDays(START, n - 1);

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    profile: { startDate: START },
    settings: { spent: {}, classId: null, cycle: 1 },
    sessions: [], exercises: [], pain: [], measurements: [], skills: [], photos: [], xp: 0, loot: [],
    ...over,
  } as unknown as Snapshot;
}
const trained = (n: number, feel = 'right') => ({ exerciseId: 'cat-cow', type: 'mobility', sets: 2, holdSec: 0, feel, date: day(n) });
const session = (n: number, kind = 'full', painBefore = 0) => ({ kind, date: day(n), minutes: 15, painBefore });

test('missed days take nothing away except the streak', () => {
  const s = snap({ xp: 350, exercises: [1, 2, 3].map((n) => trained(n)) as never, sessions: [1, 2, 3].map((n) => session(n)) as never });
  const before = derive(s, day(3), metrics);
  const after = derive(s, day(30), metrics);
  assert.equal(after.level, before.level);
  assert.equal(after.xpInto, before.xpInto);
  assert.equal(after.rank, before.rank);
  assert.deepEqual(after.stats, before.stats);
  assert.deepEqual(after.titles, before.titles);
});

test('a painful exercise is no active day and gives no strength or mobility', () => {
  const p = derive(snap({ exercises: [trained(1, 'painful')] as never }), day(1), metrics);
  assert.equal(p.activeDates.length, 0);
  assert.equal(p.stats.MOB, derive(snap(), day(1), metrics).stats.MOB);
  assert.ok(p.titles.has('listener'), 'stopping in time earns a title');
});

test('alignment moves only with measurements', () => {
  const busy = snap({ xp: 9000, exercises: Array.from({ length: 80 }, (_, i) => trained(i + 1)) as never });
  assert.equal(derive(busy, day(80), metrics).stats.ALN, 0);
  const measured = snap({ measurements: [{ metric: 'cva', value: 42, date: day(1) }, { metric: 'cva', value: 52, date: day(28) }] as never });
  assert.ok(derive(measured, day(28), metrics).stats.ALN > 0);
});

test('pain above 3/10 in the last week closes the dungeon', () => {
  const calm = snap({ sessions: [session(1)] as never });
  assert.equal(derive(calm, day(8), metrics).dungeon.state, 'open');
  const sore = snap({ sessions: [session(1), session(6, 'gentle', 5)] as never });
  assert.equal(derive(sore, day(8), metrics).dungeon.state, 'resting');
});

test('New Game+ restarts the days and keeps everything earned', () => {
  const old = snap({ xp: 5000, exercises: Array.from({ length: 45 }, (_, i) => trained(i * 2 + 1)) as never });
  const next = { ...old, profile: { ...old.profile, startDate: day(95) }, settings: { ...old.settings, cycle: 2 } };
  const [a, b] = [derive(old, day(95), metrics), derive(next, day(95), metrics)];
  assert.equal(b.day, 1);
  assert.equal(b.maintenance, false);
  assert.equal(b.rank, a.rank);
  assert.equal(b.level, a.level);
  assert.deepEqual(b.stats, a.stats);
  assert.ok(b.retest, 'measurements open again');
});

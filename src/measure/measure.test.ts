import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { alignmentStat, bossResult, cva, pelvicTilt, shoulderAngle, stuckMetrics, verdict, type Metric } from './measure.ts';

const metrics: Metric[] = JSON.parse(fs.readFileSync(new URL('../content/metrics.json', import.meta.url), 'utf8'));
const m = (id: string) => metrics.find((x) => x.id === id)!;
const at = (date: string, metric: string, value: number) => ({ date, metric, value });

test('angles match hand-worked cases, facing either way', () => {
  assert.equal(cva({ x: 100, y: 0 }, { x: 0, y: 100 }), 45);
  assert.equal(cva({ x: -100, y: 0 }, { x: 0, y: 100 }), 45);
  assert.ok(cva({ x: 50, y: 0 }, { x: 0, y: 100 }) > 60);
  assert.equal(shoulderAngle({ x: 0, y: 0 }, { x: 100, y: 100 }, 1), 45);
  assert.equal(shoulderAngle({ x: 0, y: 0 }, { x: -100, y: 100 }, -1), 45);
  assert.equal(shoulderAngle({ x: 0, y: 0 }, { x: 0, y: 100 }, 1), 0);
  assert.equal(pelvicTilt({ x: 100, y: 100 }, { x: 0, y: 100 }), 0);
  assert.equal(pelvicTilt({ x: 100, y: 120 }, { x: 0, y: 100 }), 11.3);
});

test('small changes count as measuring error', () => {
  assert.equal(verdict(m('cva'), 45, 46), 'same');
  assert.equal(verdict(m('cva'), 45, 48), 'small');
  assert.equal(verdict(m('cva'), 45, 51), 'clear');
  assert.equal(verdict(m('pec-length'), 6, 4), 'clear');
  assert.equal(verdict(m('wall-distance'), 3, 4), 'down');
});

test('ALN moves only with real alignment gains', () => {
  assert.equal(alignmentStat(metrics, []), 0);
  assert.equal(alignmentStat(metrics, [at('2026-01-01', 'cva', 45)]), 0);
  assert.equal(alignmentStat(metrics, [at('2026-01-01', 'cva', 45), at('2026-02-01', 'cva', 46)]), 0);
  assert.equal(alignmentStat(metrics, [at('2026-01-01', 'cva', 45), at('2026-02-01', 'cva', 50)]), 2);
  assert.equal(alignmentStat(metrics, [at('2026-01-01', 'plank-hold', 20), at('2026-02-01', 'plank-hold', 90)]), 0);
});

test('a boss falls when one number beats the last re-test', () => {
  const base = [at('2026-01-01', 'cva', 45), at('2026-01-01', 'plank-hold', 30)];
  assert.equal(bossResult(metrics, [...base, at('2026-01-28', 'cva', 45.5), at('2026-01-28', 'plank-hold', 31)], '2026-01-28').defeated, false);
  const win = bossResult(metrics, [...base, at('2026-01-28', 'cva', 45), at('2026-01-28', 'plank-hold', 40)], '2026-01-28');
  assert.equal(win.defeated, true);
  assert.equal(win.rows.length, 2);
});

test('advice for a flat metric starts on day 42', () => {
  const flat = [at('2026-01-01', 'cva', 45), at('2026-02-10', 'cva', 45)];
  assert.equal(stuckMetrics(metrics, flat, '2026-01-01', 41).length, 0);
  assert.deepEqual(stuckMetrics(metrics, flat, '2026-01-01', 42).map((x) => x.id), ['cva']);
  assert.equal(stuckMetrics(metrics, [...flat, at('2026-02-11', 'cva', 50)], '2026-01-01', 42).length, 0);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cva } from '../measure/measure.ts';
import { FORM_START, angleAt, formStep, marksFrom, type FormRule, type P } from './pose.ts';

const rules: Record<string, FormRule> = JSON.parse(fs.readFileSync(new URL('../content/form.json', import.meta.url), 'utf8'));
const exercises: { id: string }[] = JSON.parse(fs.readFileSync(new URL('../content/exercises.json', import.meta.url), 'utf8'));
const p = (x: number, y: number, visibility = 1): P => ({ x, y, visibility });

/** A side-on squatting figure with a chosen knee angle; the left side faces the camera. */
function squatter(knee: number, lean = 20, seen = 1): P[] {
  const pts = Array.from({ length: 33 }, () => p(0.5, 0.5, 0.1));
  const r = (d: number) => (d * Math.PI) / 180;
  const ankle = p(0.5, 0.9, seen), kn = p(0.5, 0.7, seen);
  const hip = p(kn.x - 0.2 * Math.sin(r(180 - knee)), kn.y - 0.2 * Math.cos(r(180 - knee)), seen);
  const sh = p(hip.x + 0.25 * Math.sin(r(lean)), hip.y - 0.25 * Math.cos(r(lean)), seen);
  Object.assign(pts, { 27: ankle, 25: kn, 23: hip, 11: sh });
  return pts;
}
const run = (angles: number[], lean = 20, seen = 1) =>
  angles.reduce((s, a) => formStep(s, rules['chair-squat'], squatter(a, lean, seen), 1, 0.1), FORM_START);
const hold = (a: number, n = 6) => Array<number>(n).fill(a);

test('angles are right, also when the picture is not square', () => {
  assert.equal(Math.round(angleAt(p(0, 1), p(0, 0), p(1, 0), 1)), 90);
  assert.equal(Math.round(angleAt(p(1, 0.5), p(0, 0), p(1, 0), 2)), 45);
});

test('full squats count; half squats do not', () => {
  const one = [...hold(170), ...hold(95), ...hold(170)];
  assert.equal(run([...one, ...one, ...one]).reps, 3);
  assert.equal(run([...hold(170), ...hold(130), ...hold(170)]).reps, 0);
});

test('leaning far forward gives a warning, and hidden bodies are not judged', () => {
  assert.equal(run(hold(100), 20).warning, null);
  assert.equal(run(hold(100), 75).warning, 'Chest up a little');
  const hidden = run(hold(100), 75, 0.2);
  assert.deepEqual([hidden.visible, hidden.warning, hidden.reps], [false, null, 0]);
});

test('every camera rule belongs to an exercise', () => {
  for (const id of Object.keys(rules)) assert.ok(exercises.some((e) => e.id === id), id);
});

test('photo marks put C7 behind the ear and the shoulder, facing either way', () => {
  for (const f of [1, -1]) {
    const pts = Array.from({ length: 33 }, () => p(0.5, 0.5, 0.1));
    Object.assign(pts, { 0: p(0.5 + f * 0.06, 0.14), 7: p(0.5 + f * 0.02, 0.13), 11: p(0.5, 0.22), 23: p(0.5, 0.5) });
    const m = marksFrom(pts, 1.5);
    assert.ok((m.ear.x - m.c7.x) * f > 0 && (m.shoulder.x - m.c7.x) * f > 0 && (m.asis.x - m.psis.x) * f > 0);
    const angle = cva({ x: m.ear.x, y: m.ear.y * 1.5 }, { x: m.c7.x, y: m.c7.y * 1.5 });
    assert.ok(angle > 35 && angle < 75, String(angle));
  }
});

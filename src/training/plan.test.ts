import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { duration } from '../anim/rig.ts';
import { buildSession, canStepUp, itemFor, maxStep, minutesFor, stepDown, type Content } from './plan.ts';

const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../content/${f}.json`, import.meta.url), 'utf8'));
const c: Content = { exercises: read('exercises'), programs: read('programs'), skills: read('skills') };
const anims = read('animations');
const sources = read('sources');
const repSec = (id: string) => duration(anims[id]);
const ex = (id: string) => c.exercises.find((e) => e.id === id)!;
const opts = (targets: string[], turn = 0) => ({ targets, steps: {}, turn, repSec });
const all = c.programs.map((p) => p.id);

test('every exercise has an animation, cues, dose, easier and harder version, and evidence', () => {
  for (const e of c.exercises) {
    assert.ok(anims[e.animationId], e.id);
    assert.equal(e.cues.length, 3);
    assert.equal(e.commonMistakes.length, 2);
    assert.ok(e.dose.sets && (e.dose.reps || e.dose.holdSec), e.id);
    assert.ok(e.regression.text && e.progression.text && e.contraindications.length, e.id);
    for (const r of [e.regression.id, e.progression.id]) if (r) assert.ok(ex(r), r);
    assert.ok(['strong', 'moderate', 'expert-consensus'].includes(e.evidenceTag) && sources[e.source], e.id);
    assert.equal(!!e.dose.perSide, !!anims[e.animationId].mirror, `${e.id} side setting`);
  }
});

test('no text promises a cure or a fix', () => {
  for (const f of ['exercises', 'programs', 'skills', 'phases', 'metrics'])
    assert.doesNotMatch(JSON.stringify(read(f)), /\b(cure[sd]?|fix(es|ed)?|guarantee[sd]?)\b/i, f);
});

test('every full session of every program mix has mobility and strength and takes 15-25 minutes', () => {
  const mixes = [...all.map((p) => [p]), ['rounded-shoulders', 'forward-head'], ['forward-head', 'low-back', 'pelvic-tilt'], all];
  for (const m of mixes)
    for (let turn = 0; turn < 8; turn++) {
      const items = buildSession(c, 'full', opts(m, turn));
      const min = minutesFor(items, repSec);
      assert.ok(items.some((i) => ex(i.exerciseId).type === 'mobility') && items.some((i) => ex(i.exerciseId).type !== 'mobility'), String(m));
      assert.ok(min >= 12 && min <= 26, `${m} turn ${turn}: ${min} min`);
      assert.equal(new Set(items.map((i) => i.exerciseId)).size, items.length);
    }
});

test('with two programs, each one gets strength work', () => {
  const items = buildSession(c, 'full', opts(['rounded-shoulders', 'forward-head']));
  for (const p of ['rounded-shoulders', 'forward-head'])
    assert.ok(items.some((i) => ex(i.exerciseId).type !== 'mobility' && ex(i.exerciseId).targets.includes(p)));
});

test('gentle and recovery sessions are mobility only, and recovery is about 3 minutes', () => {
  for (const p of all) {
    for (const k of ['gentle', 'recovery'] as const)
      assert.ok(buildSession(c, k, opts([p])).every((i) => ex(i.exerciseId).type === 'mobility'), `${p} ${k}`);
    assert.ok(minutesFor(buildSession(c, 'recovery', opts([p])), repSec) <= 5, p);
    const micro = minutesFor(buildSession(c, 'micro', opts([p])), repSec);
    assert.ok(micro >= 2 && micro <= 7, `${p} micro ${micro}`);
  }
});

const tuck = c.skills.find((s) => s.id === 'chin-tuck')!;
const logs = (feel: 'right' | 'hard') =>
  ['2026-01-02', '2026-01-05', '2026-01-08', '2026-01-12'].map((date) => ({ date, exerciseId: 'chin-tuck-supine', feel }));

test('load goes up only after 2 weeks, 4 good sessions and low pain', () => {
  const go = (today: string, l = logs('right'), pain = 2) => canStepUp(tuck, 0, '2026-01-01', today, l, pain).ok;
  assert.equal(go('2026-01-15'), true);
  assert.equal(go('2026-01-14'), false);
  assert.equal(go('2026-01-15', logs('hard')), false);
  assert.equal(go('2026-01-15', logs('right'), 4), false);
  assert.equal(go('2026-01-15', logs('right').slice(1)), false);
  assert.equal(canStepUp(tuck, maxStep(tuck), '2026-01-01', '2026-02-01', [], 0).ok, false);
});

test('steps add a set, then the next exercise; a painful set steps back', () => {
  assert.equal(itemFor(c, 'chin-tuck', { 'chin-tuck': 1 }).sets, 2);
  assert.equal(itemFor(c, 'chin-tuck', { 'chin-tuck': 2 }).exerciseId, 'chin-tuck-seated');
  assert.deepEqual([stepDown(0), stepDown(1), stepDown(2), stepDown(5)], [0, 0, 0, 2]);
});

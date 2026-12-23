import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dist, duration, fullPose, keyAt, LEN, mirrored, MUSCLE_NAMES, poseAt, project, solve, tempoText, type Animation } from './rig.ts';

const anims: Record<string, Animation> = JSON.parse(fs.readFileSync(new URL('../content/animations.json', import.meta.url), 'utf8'));

for (const [id, a] of Object.entries(anims)) {
  test(`${id}: limbs keep their length and nothing goes through the floor`, () => {
    for (const anim of a.mirror ? [a, mirrored(a)] : [a])
      for (let t = 0; t < duration(a); t += 0.2) {
        const s = solve(poseAt(anim, t), a.hands);
        const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 0.1, `${x} vs ${y} at ${t}`);
        near(dist(s.shL, s.elbowL), LEN.upperArm);
        near(dist(s.elbowR, s.handR), LEN.foreArm);
        near(dist(s.hipL, s.kneeL), LEN.thigh);
        near(dist(s.kneeR, s.ankleR), LEN.shin);
        for (const k of ['pelvis', 'c7', 'head', 'handL', 'handR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'elbowL', 'elbowR'] as const)
          assert.ok(s[k][1] > -4, `${k} is ${s[k][1].toFixed(1)} below the floor at ${t.toFixed(1)}s`);
      }
  });
  test(`${id}: loops without a jump, has work phases, a mistake and known muscles`, () => {
    const start = poseAt(a, 0), end = poseAt(a, duration(a) - 0.001);
    for (const k of ['r', 'l', 'b', 'w', 'n', 'q'] as const) assert.ok(Math.abs(start[k] - end[k]) < 0.5, k);
    assert.ok(a.keys.some((k) => k.work));
    assert.ok(Object.keys(a.wrong).length > 0);
    a.glow.forEach((g) => assert.ok(MUSCLE_NAMES.includes(g), g));
  });
}

test('mirroring twice gives the same picture', () => {
  const a = anims['bird-dog'];
  const twice = mirrored(mirrored(a));
  const p = solve(poseAt(a, 2), a.hands), q = solve(poseAt(twice, 2), a.hands);
  assert.ok(dist(p.handR, q.handR) < 0.01 && dist(p.ankleL, q.ankleL) < 0.01);
  const w = solve(fullPose(twice, twice.keys[0], true), a.hands), v = solve(fullPose(a, a.keys[0], true), a.hands);
  assert.ok(dist(w.head, v.head) < 0.01 && dist(w.handR, v.handR) < 0.01);
});

test('the tempo count follows the keys', () => {
  const a = anims['chin-tuck-supine'];
  assert.equal(tempoText(a), 'tuck 2 • hold 5 • release 2');
  assert.deepEqual([keyAt(a, 0.5).count, keyAt(a, 2.1).index, keyAt(a, 6.5).count], [1, 1, 5]);
});

test('the front view looks at the face', () => {
  assert.ok(project([10, 0, 0], 'front').d > project([0, 0, 0], 'front').d);
});

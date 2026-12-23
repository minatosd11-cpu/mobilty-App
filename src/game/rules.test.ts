import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayNumber, localDate, weekOf } from './dates.ts';
import { adherence, chestDrops, dungeonState, exerciseXp, kindForToday, levelFor, rankFor, retestDue, statsFor, streakFor, unspentPoints } from './rules.ts';

const zero = { STR: 0, MOB: 0, END: 0, DSC: 0 };

test('dates use the local calendar', () => {
  assert.equal(localDate(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(localDate(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(dayNumber('2026-01-01', '2026-01-01'), 1);
  assert.equal(dayNumber('2026-03-01', '2026-04-01'), 32);
  assert.equal(weekOf('2026-12-23'), '2026-12-21');
  assert.equal(weekOf('2026-12-27'), '2026-12-21');
});

test('levels cost 100 x n', () => {
  assert.equal(levelFor(99).level, 1);
  assert.equal(levelFor(100).level, 2);
  assert.equal(levelFor(299).level, 2);
  assert.deepEqual(levelFor(310), { level: 3, into: 10, need: 300 });
  assert.equal(unspentPoints(3, { ...zero, STR: 2 }), 4);
});

test('ranks follow active days', () => {
  assert.deepEqual([0, 9, 10, 25, 40, 60, 80, 200].map((d) => rankFor(d).rank), ['E', 'E', 'D', 'C', 'B', 'A', 'S', 'S']);
});

test('painful exercises earn no XP and no stats; ALN is never an earned stat', () => {
  assert.equal(exerciseXp('painful'), 0);
  assert.equal(exerciseXp('hard'), 10);
  const s = statsFor([{ type: 'strength', feel: 'painful', holdSec: 60 }], 0, 0, zero);
  assert.deepEqual(s, { STR: 1, MOB: 1, END: 1, DSC: 1 });
});

test('one missed day a week is covered by the shield', () => {
  const s = streakFor(['2026-01-05', '2026-01-06', '2026-01-08'], [], '2026-01-08');
  assert.deepEqual(s, { current: 3, shieldsLeft: 0, needsRecovery: false });
});

test('a second missed day pauses the streak and a recovery quest closes the gap', () => {
  const days = ['2026-01-05', '2026-01-07', '2026-01-09'];
  assert.deepEqual(streakFor(days, [], '2026-01-09'), { current: 3, shieldsLeft: 0, needsRecovery: true });
  assert.equal(streakFor(days, ['2026-01-09'], '2026-01-09').needsRecovery, false);
});

test('today is not a missed day yet, and shields refill on Monday', () => {
  assert.equal(streakFor(['2026-01-05'], [], '2026-01-06').shieldsLeft, 1);
  assert.equal(streakFor(['2026-01-05', '2026-01-07'], [], '2026-01-12').shieldsLeft, 1);
});

test('only 7 empty days in a row start the count again', () => {
  assert.equal(streakFor(['2026-01-05'], [], '2026-01-12').current, 1);
  assert.equal(streakFor(['2026-01-05'], [], '2026-01-13').current, 0);
});

test('full sessions land 3-4 times a week, never two days in a row', () => {
  const done: { date: string; kind: 'full' | 'micro' }[] = [];
  let d = '2026-01-05';
  for (let i = 0; i < 28; i++, d = addDays(d, 1)) done.push({ date: d, kind: kindForToday(done, d, false) });
  const full = done.filter((x) => x.kind === 'full').length;
  assert.ok(full >= 12 && full <= 16, String(full));
  done.forEach((x, i) => assert.ok(!(i && x.kind === 'full' && done[i - 1].kind === 'full')));
  assert.deepEqual(adherence(done, '2026-02-01', false), { done: 3, planned: 3 });
});

test('the dungeon opens every 7 days and rests when pain was above 3', () => {
  assert.equal(dungeonState(6, [], 0).state, 'locked');
  assert.equal(dungeonState(7, [], 0).state, 'open');
  assert.equal(dungeonState(9, [8], 0).state, 'done');
  assert.equal(dungeonState(14, [8], 0).state, 'open');
  assert.equal(dungeonState(14, [8], 4).state, 'resting');
});

test('re-tests wait for the player, and 28, 56 and 90 are bosses', () => {
  assert.deepEqual(retestDue(1, []), { day: 1, boss: false });
  assert.equal(retestDue(13, [1]), null);
  assert.deepEqual(retestDue(15, [1]), { day: 14, boss: false });
  assert.deepEqual(retestDue(31, [1, 15]), { day: 28, boss: true });
  assert.deepEqual(retestDue(45, [1, 15]), { day: 42, boss: true });
  assert.equal(retestDue(95, [1, 90]), null);
});

test('chests', () => {
  assert.equal(chestDrops(0, 0.2), true);
  assert.equal(chestDrops(0, 0.5), false);
  assert.equal(chestDrops(4, 0.99), true);
});

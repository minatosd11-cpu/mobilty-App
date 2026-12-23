import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDate } from '../game/dates.ts';
import { isQuiet, planReminders } from './plan-reminders.ts';

const prefs = { reminders: 3, quietStart: 22, quietEnd: 8, calm: false, deskSince: null as number | null };
const now = new Date(2026, 0, 5, 7, 30);
const perDay = (list: { at: Date }[]) => {
  const n: Record<string, number> = {};
  list.forEach((r) => (n[localDate(r.at)] = (n[localDate(r.at)] ?? 0) + 1));
  return n;
};

test('quiet hours can cross midnight', () => {
  assert.equal(isQuiet(23, 22, 8), true);
  assert.equal(isQuiet(7, 22, 8), true);
  assert.equal(isQuiet(8, 22, 8), false);
  assert.equal(isQuiet(13, 12, 14), true);
});

test('never more than 3 a day, never in quiet hours, desk timer and boss included', () => {
  for (const day of [1, 24, 26, 41, 54, 88]) {
    const list = planReminders(day, false, { ...prefs, deskSince: now.getTime() }, now);
    assert.ok(Math.max(...Object.values(perDay(list))) <= 3);
    assert.ok(list.every((r) => !isQuiet(r.at.getHours(), 22, 8)));
  }
});

test('a cleared quest stops the reminders for that day, and 0 means none', () => {
  assert.equal(perDay(planReminders(1, true, prefs, now))['2026-01-05'], undefined);
  assert.equal(planReminders(1, false, { ...prefs, reminders: 0 }, now).length, 0);
});

test('from day 43 there is one a day, and the boss warning comes 2 days before', () => {
  assert.ok(Object.values(perDay(planReminders(43, false, prefs, now))).every((n) => n === 1));
  assert.match(planReminders(26, false, prefs, now)[0].body, /Boss Battle in 2 days/);
  assert.match(planReminders(26, false, { ...prefs, calm: true }, now)[0].body, /re-test is in 2 days/);
});

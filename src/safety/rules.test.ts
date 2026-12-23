/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  screeningResult,
  redFlagResult,
  needsRedFlagCheck,
  sessionAfterCheck,
} from './rules.ts';

test('screening: all "no" is clear', () => {
  assert.equal(screeningResult({ injury: false, pregnancy: false, osteoporosis: false, spine: false }), 'clear');
});

test('screening: any "yes" advises clearance', () => {
  assert.equal(screeningResult({ injury: false, pregnancy: false, osteoporosis: true, spine: false }), 'clearance-advised');
});

test('red flags: all "no" is clear', () => {
  assert.equal(redFlagResult({ numbness: false, bladder: false }), 'clear');
});

test('red flags: any "yes" blocks training', () => {
  assert.equal(redFlagResult({ numbness: false, bladder: true }), 'blocked');
});

test('pain 7+ shows the red-flag list; 6 does not', () => {
  assert.equal(needsRedFlagCheck(6), false);
  assert.equal(needsRedFlagCheck(7), true);
  assert.equal(needsRedFlagCheck(10), true);
});

test('pain 6+ or discomfort over 24 hours always gives the gentle session', () => {
  assert.equal(sessionAfterCheck('full', 5, false), 'full');
  assert.equal(sessionAfterCheck('full', 6, false), 'gentle');
  assert.equal(sessionAfterCheck('dungeon', 0, true), 'gentle');
});

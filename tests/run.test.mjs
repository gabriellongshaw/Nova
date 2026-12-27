import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRun, checkRun, maxKills } from '../api/game.js';

test('a run needs a score, kills and pickups', () => {
  assert.deepEqual(cleanRun({ score: 30, kills: 15, pickups: 1 }), { score: 30, kills: 15, pickups: 1 });
  assert.equal(cleanRun({ score: 30, kills: 15 }), null);
});

test('a fair run passes', () => {
  assert.equal(checkRun({ score: 1200, kills: 60, pickups: 4 }, 90), null);
});

test('kills faster than enemies can arrive are refused', () => {
  assert.equal(checkRun({ score: 400, kills: 200, pickups: 0 }, 20), 'kills');
  assert.ok(maxKills(60) > maxKills(30));
});

test('score must match what kills can be worth', () => {
  assert.equal(checkRun({ score: 50, kills: 10, pickups: 0 }, 30), 'score-low');
  assert.equal(checkRun({ score: 800, kills: 10, pickups: 0 }, 30), 'score-high');
  assert.equal(checkRun({ score: 200, kills: 10, pickups: 11 }, 30), 'pickups');
});

test('runs that are too short are refused', () => {
  assert.equal(checkRun({ score: 0, kills: 0, pickups: 0 }, 1), 'too-short');
});
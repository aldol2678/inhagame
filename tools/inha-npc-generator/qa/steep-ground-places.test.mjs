import test from 'node:test';
import assert from 'node:assert/strict';
import { insideRing, judge, LEANING_GRADE, steepestBetween, steepPlaces, SUSPECT_GRADE } from './steep-ground-places.mjs';

test('a short bank inside a pair is found although the pair as a whole is gentler', () => {
  const step = x => x < .3 ? 0 : x > .4 ? .15 : (x - .3) * 1.5, from = { x: 0, z: 0 }, to = { x: .5, z: 0 };
  assert.ok(Math.abs(step(.5) - step(0)) / .5 < SUSPECT_GRADE);
  assert.ok(Math.abs(steepestBetween(from, to, step) - 1.5) < 1e-9);
  assert.equal(steepestBetween(from, to, () => 3), 0);
});

test('a place is real when the walk goes over water or the ground tears the body apart, and only then', () => {
  assert.equal(judge({ steepest: .57, leadsToWater: true }), 'REAL_WAY_OVER_WATER');
  assert.equal(judge({ steepest: LEANING_GRADE, leadsToWater: false }), 'REAL_BODY_LEANS');
  assert.equal(judge({ steepest: LEANING_GRADE - .01, leadsToWater: false }), 'SLOPE_ONLY');
  const square = [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 2 }, { x: 0, z: 2 }];
  assert.equal(insideRing(1, 1, square), true);
  assert.equal(insideRing(3, 1, square), false);
});

test('every suspect of the campus gets one verdict and belongs to one place', async () => {
  // The ground is still being worked on, so the numbers of a day are kept in the README, not here.
  const r = await steepPlaces({ stepMs: 400 });
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(r.verdicts), r.suspects);
  assert.equal(r.pairs.length, r.suspects);
  assert.equal(r.places.reduce((n, place) => n + place.pairs, 0), r.suspects);
  for (const place of r.places) assert.equal(sum(place.verdicts), place.pairs);
  for (const pair of r.pairs) {
    assert.ok(pair.grade > SUSPECT_GRADE && pair.steepest >= pair.grade - 1e-6, `${pair.id} at ${pair.ms}`);
    if (pair.verdict === 'REAL_WAY_OVER_WATER') assert.ok(r.overWater[pair.id] > 0, `${pair.id} never walks over water`);
    if (pair.verdict === 'SLOPE_ONLY') assert.ok(pair.steepest < LEANING_GRADE);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { facesAround, gapsFrom } from './helpers/anime-canal-sight.mjs';

// Floors, steps and walls of their own meet the ground of the campus here. Pictures of 541 places showed the sky below the
// ground at some of them, because two edges only touched, or lay at different heights. The same looks, by calculation.
const { loadLiftField } = await import('../src/anime-canal/lift.js'), { roadviewGroundHeight } = await import('../src/roadview-layout.js');
const field = loadLiftField();
/** Looks half a right angle to both sides of `yaw` (degrees from north to east), and down from `least` to 40 degrees: flatter looks end behind what is laid out here, or in the water of the canal. */
function closed(rows, [x, z, yaw, least = 2.5]) {
  const gaps = gapsFrom(rows, { x, z, eye: roadviewGroundHeight(x, z) + field.heightAt(x, z) + 1.05, turns: [yaw - 45, yaw + 45, .75], downs: [least, 40, .1] });
  assert.equal(gaps.length, 0, `from ${x}, ${z} one sees below the ground at ${gaps.slice(0, 5).map(({ turn, down }) => `${turn} ${down.toFixed(1)}`)}`);
}

test('nobody at the stadium looks below its stands, pitches and pavements', async () => {
  const rows = await facesAround([-72, 48], 78, { sports: true });
  for (const look of [[-120, 24, 270], [-120, 24, 225], [-104, 8, 135], [-104, 56, 315], [-88, 8, 225], [-72, 24, 135], [-72, 72, 315], [-72, 88, 225], [-56, 72, 315], [-56, 72, 45], [-40, 56, 45], [-24, 56, 270]]) closed(rows, look);
});

test('nobody before 본관 looks below its great stairs and its porch', async () => {
  const rows = await facesAround([62, -4], 50, { houses: ['bldg_01', 'bldg_01_front', 'bldg_01_back'] });
  for (const look of [[88, 8, 225], [56, -16, 320, 9], [38, 2, 315, 9]]) closed(rows, look);
});

test('nobody before 하이테크센터 looks below the slabs of its square and the brick of its court', async () => {
  const rows = await facesAround([162, 60], 50, { houses: ['bldg_hitech', 'bldg_hitech_front'] });
  for (const look of [[168, 72, 135], [165, 67, 130], [156, 49, 45], [156, 49, 315]]) closed(rows, look);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { STUDENT_BACK_GATE_WALK } from '../src/back-approach-layout.js';
import { OBSTACLES } from '../src/campus-layout.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { studentCampusGroundHeight } from '../src/student-center-runtime.js';
import { cameraSafeFraction, canOccupy, resolveHeight } from '../src/world-collision.js';

// 학생회관 in the look: another house above the floors, stairs and doors that people walk through today.
await nullApp();
const [{ hallAt, isOldStudent, studentOutline, studentSolids }, { builtSolids, keptSolids }, { atlasLayers }] = await Promise.all(['student-hall', 'solids', 'atlas'].map(name => import(`../src/anime-canal/${name}.js`)));
const reaches = ({ polygon }, r = 66) => polygon?.some(({ x, z }) => Math.hypot(x - 150, z - 10) < r) ?? false;
const own = studentSolids(), today = OBSTACLES.filter(solid => reaches(solid)), look = [...keptSolids(OBSTACLES), ...builtSolids()].filter(solid => reaches(solid));

/** Every spot of a stretch, in metres from the middle of the house, where one can stand today: { x, y, z } with the feet on the highest floor up to `level`. */
function* spots([x0, x1], [z0, z1], level = 0) {
  for (let u = x0; u <= x1; u++) for (let v = z0; v <= z1; v++) {
    const { x, z } = hallAt(u, v), floor = studentCampusGroundHeight(x, z, level), y = Math.max(floor ?? 0, floor === null ? roadviewGroundHeight(x, z) : 0) + WALK_SHAPE.footOffset;
    if (canOccupy({ x, y, z }, WALK_SHAPE, today)) yield { u, v, x, y, z };
  }
}
const stopped = (spot, list = look) => list.filter(solid => !canOccupy(spot, WALK_SHAPE, [solid])).map(({ id }) => id);

test('the terrace, its stairs, the way under the house and the walk to the back gate stay open', () => {
  let many = 0;
  for (const [name, across, deep, level] of [['terrace', [-30, 30], [2, 11], 9], ['stairs', [-6, 6], [12, 27], 9], ['curved steps', [-35, -21], [13, 25], 9], ['passage', [31, 36], [-26, 8], 0], ['before the stairs', [-36, 6], [28, 44], 0]])
    for (const spot of spots(across, deep, level)) { many++; for (const id of stopped(spot)) assert.match(id, /^student_hall_(column|pillar)_\d$/, `${name}: ${id} at ${spot.u}, ${spot.v}`); }
  assert.ok(many > 1000, `${many} places`);
  const [from, ...way] = STUDENT_BACK_GATE_WALK.points; let at = from;
  for (const to of way) { for (let k = 0; k <= 20; k++) { const x = at.x + (to.x - at.x) * k / 20, z = at.z + (to.z - at.z) * k / 20; assert.deepEqual(stopped({ x, z, y: roadviewGroundHeight(x, z) + WALK_SHAPE.footOffset }), [], `back gate walk at ${x.toFixed(1)}, ${z.toFixed(1)}`); } at = to; }
});

test('nothing is left of the upper floors that the look does not show, and its own roofs carry who lands on them', () => {
  const upper = OBSTACLES.filter(isOldStudent), kept = keptSolids(OBSTACLES);
  assert.ok(upper.length > 60 && !kept.some(isOldStudent));
  // Today's floors above the terrace, seen from the look: whatever holds somebody up there is drawn there.
  for (const [u, v, top] of [[0, -10, 11.7], [-20, -12, 11.7], [55, 30, 6.9]]) {
    const { x, z } = hallAt(u, v), y = top + 2 + WALK_SHAPE.footOffset;
    assert.ok(Math.abs(resolveHeight({ x, y, z }, 1, WALK_SHAPE.footOffset, look) - top - WALK_SHAPE.footOffset) < .01, `${u}, ${v}: ${resolveHeight({ x, y, z }, 1, WALK_SHAPE.footOffset, look)}`);
  }
  // Below the wing one walks between the pillars, and hits the ceiling only up there.
  const { x, z } = hallAt(34, 4), feet = WALK_SHAPE.footOffset, under = resolveHeight({ x, y: feet, z }, feet + 20, feet, look) + WALK_SHAPE.headOffset;
  assert.ok(Math.abs(under - 4.42) < .01, `ceiling at ${under}`);
});

test('the camera stands nearly as far behind the player on the terrace as today', () => {
  const places = [...spots([-30, 30], [3, 11], 9)].filter((_, i) => i % 5 === 0);
  const far = list => { let sum = 0, many = 0; for (const { x, y, z } of places) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, eye = [x, y - .35, z]; sum += cameraSafeFraction(eye, [x + Math.sin(a) * 7, y + 1.8, z - Math.cos(a) * 7], list); many++; } return sum / many; };
  const before = far(today), after = far(look);
  assert.ok(after > before * .8, `${after.toFixed(2)} of the way instead of ${before.toFixed(2)}`);
});

test('the maps show the outline of the house that stands there', () => {
  const ring = studentOutline(), rings = atlasLayers().find(({ name }) => name === 'hall').rings;
  assert.equal(rings.filter(points => points.length === ring.length && points.every(([x, z], i) => x === ring[i].x && z === ring[i].z)).length, 1);
  for (const { id, polygon } of own) if (!/stair|pillar|column/.test(id)) for (const { x, z } of polygon) assert.ok(polygonOverlap(x, z, ring, .6), `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { BIRYONG_APPROACH, BIRYONG_CENTER, BIRYONG_EVENT_NPC, BIRYONG_PLAZA_PATHS, ECHO_CENTER, ECHO_CENTER_RADIUS, ECHO_STONE_RING_RADIUS, ECHO_STONES, shownTower } from '../src/biryong/biryong-layout.js';
import { OBSTACLES } from '../src/campus-layout.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';
import { cameraSafeFraction, canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// 비룡탑 in the look: the tower and its square stand where the photographs show them; the ring of 울림돌, the walk to it and whoever waits there keep their places.
await nullApp();
const [{ BLOCKS, CUBES, DRAGON, isOldTower, LANDING, LOWER, PLANE_ROAD, RIMS, SHOWN_TOWER, SQUARE, towerAt, towerGround, towerOf, towerRing, towerSolids, towerWalk }, { builtSolids, createSolids, keptSolids }, { hillWalk }, { loadLiftField }, { within }, { atlasWays }] =
  await Promise.all(['tower-square', 'solids', 'raised-ground', 'lift', 'real-map', 'atlas'].map(name => import(`../src/anime-canal/${name}.js`)));
const near = solid => (solid.polygon ?? [{ x: solid.minX, z: solid.minZ }, { x: solid.maxX, z: solid.maxZ }]).some(({ x, z }) => Math.hypot(x - BIRYONG_CENTER.x, z - BIRYONG_CENTER.z) < 32);
const field = loadLiftField(), old = OBSTACLES.filter(near), look = [...keptSolids(OBSTACLES), ...builtSolids()].filter(near), foot = WALK_SHAPE.footOffset;
const level = (x, z) => towerWalk(x, z) + towerGround(x, z), standing = (x, z) => ({ x, z, y: roadviewGroundHeight(x, z) + foot });

test('the event of 울림돌 finds its ring, its walk and its neighbour as they were', () => {
  for (const [name, { x, z }] of Object.entries({ tower: BIRYONG_APPROACH.tower, echo: ECHO_CENTER, npc: BIRYONG_EVENT_NPC, ...Object.fromEntries(ECHO_STONES.map(stone => [stone.id, stone])) })) assert.ok(Math.abs(towerWalk(x, z)) < .02, `${name} stands ${towerWalk(x, z)} above the ground of the game`);
  const free = (x, z) => canOccupy({ x, y: foot, z }, WALK_SHAPE, look);
  for (const { x, z } of [BIRYONG_APPROACH.tower, BIRYONG_APPROACH.echo, ECHO_CENTER]) assert.ok(free(x, z), `${x}, ${z}`);
  for (let k = 0; k < 16; k++) for (const r of [ECHO_CENTER_RADIUS, 1.4]) assert.ok(free(ECHO_CENTER.x + Math.cos(k * Math.PI / 8) * r, ECHO_CENTER.z + Math.sin(k * Math.PI / 8) * r), 'inside the ring');
  let many = 0;
  for (const { points } of BIRYONG_PLAZA_PATHS) points.forEach((b, i) => {
    if (!i) return;
    const a = points[i - 1];
    for (let t = 0; t <= 1; t += .05) { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, today = canOccupy({ x, y: foot, z }, WALK_SHAPE, old); if (today) { many++; assert.ok(free(x, z), `the walk of the game at ${x.toFixed(2)}, ${z.toFixed(2)}`); } }
  });
  assert.ok(many > 60, `${many} places on the walk`);
  assert.ok(ECHO_STONES.every(({ id }) => look.some(solid => solid.id === id)) && ECHO_STONES.length === 18 && ECHO_STONE_RING_RADIUS === 2.3);
});

test('five low steps lead from the floor of the ring up to the landing, and people stand on what is drawn', context => {
  setRaisedGround((x, z) => hillWalk(x, z, () => 0)); context.after(() => setRaisedGround());
  let at = standing(BIRYONG_APPROACH.tower.x, BIRYONG_APPROACH.tower.z), steepest = 0; const goal = towerAt(-3, -1), heights = new Set();
  assert.ok(Math.abs(level(at.x, at.z) - LOWER) < .01);
  // To the left of the pillar, up all of the steps.
  for (const to of [towerAt(-3, 6), goal]) for (let n = 0; Math.hypot(to.x - at.x, to.z - at.z) > .05 && n < 400; n++) {
    const long = Math.hypot(to.x - at.x, to.z - at.z), s = Math.min(.06, long), before = level(at.x, at.z), next = moveAroundObstacles(at, (to.x - at.x) / long * s, (to.z - at.z) / long * s, look, WALK_SHAPE);
    at = standing(next.x, next.z); steepest = Math.max(steepest, Math.abs(level(at.x, at.z) - before)); heights.add(level(at.x, at.z).toFixed(2));
  }
  assert.ok(Math.hypot(at.x - goal.x, at.z - goal.z) < .1 && Math.abs(level(at.x, at.z) - LANDING) < .01, `${towerOf(at.x, at.z)} at ${level(at.x, at.z)}`);
  assert.ok(steepest < .11, `a step of ${steepest}`); assert.ok(heights.size >= RIMS.length + 1, [...heights].join(' '));
  // The hills are stored as they were planned.
  for (let u = -5.4; u < 5.4; u += .55) for (let v = -6; v < 11.8; v += .55) { const { x, z } = towerAt(u, v); if (towerWalk(x, z) !== null && within([u, v], SQUARE)) assert.ok(Math.abs(field.heightAt(x, z) - towerGround(x, z)) < .03, `${u.toFixed(1)}, ${v.toFixed(1)}`); }
});

test('the pillar, its blocks, the cubes and the planters stop a walker, and the camera keeps its distance on the square', () => {
  const own = towerSolids(), ids = own.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length); assert.equal(ids.filter(id => /_block_/.test(id)).length, BLOCKS.length); assert.equal(ids.filter(id => /_cube_/.test(id)).length, CUBES.length); assert.ok(ids.filter(id => /_(lane|walk)_/.test(id)).length > 10);
  const { x, z } = towerAt(DRAGON.u, DRAGON.v); assert.ok(!canOccupy({ x, y: foot + .5, z }, WALK_SHAPE, own)); assert.ok(Math.hypot(x - SHOWN_TOWER.x, z - SHOWN_TOWER.z) < .01);
  let sum = 0, today = 0, many = 0;
  for (let u = -5; u < 5; u += 1) for (let v = -5; v < 11; v += 1) {
    const place = towerAt(u, v), eye = [place.x, roadviewGroundHeight(place.x, place.z) + foot - .35, place.z]; if (!within([u, v], SQUARE) || !canOccupy({ ...place, y: eye[1] + .35 }, WALK_SHAPE, look)) continue;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, to = [place.x + Math.sin(a) * 7, eye[1] + 2.2, place.z - Math.cos(a) * 7]; sum += cameraSafeFraction(eye, to, look); today += cameraSafeFraction(eye, to, old); many++; }
  }
  assert.ok(many > 700 && sum > today * .9, `${(sum / many).toFixed(2)} of the way instead of ${(today / many).toFixed(2)} over ${many} views`);
});

test('the tower moves on the maps and in the event only while the look with its hills is shown', () => {
  const at = () => [shownTower().x, shownTower().z], first = [BIRYONG_CENTER.x, BIRYONG_CENTER.z], getPlayerPosition = () => ({ x: 0, y: foot, z: -90 });
  assert.deepEqual(at(), first);
  const hilly = createSolids({ solids: [], getPlayerPosition }), flat = createSolids({ hills: false, solids: [], getPlayerPosition });
  hilly.setActive(true); assert.deepEqual(at(), [SHOWN_TOWER.x, SHOWN_TOWER.z]);
  hilly.setActive(false); assert.deepEqual(at(), first);
  flat.setActive(true); assert.deepEqual(at(), first); flat.setActive(false);
  assert.ok(!builtSolids({ hills: false }).some(({ id }) => id.startsWith('tower_square_'))); assert.ok(OBSTACLES.some(isOldTower));
  // The road between the two rows of plane trees is on the maps once, from one end to the other.
  const line = towerRing(PLANE_ROAD), beside = ([x, z]) => { const [[ax, az], [bx, bz]] = line, long = Math.hypot(bx - ax, bz - az), t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long; return t > 4 && t < long - 1 && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long < 2.4; };
  assert.equal(atlasWays().filter(({ kind, points }) => kind === 'lane' && points.some((b, i) => i && Array.from({ length: 41 }, (_, k) => [0, 1].map(n => points[i - 1][n] + (b[n] - points[i - 1][n]) * k / 40)).some(beside))).length, 1);
});

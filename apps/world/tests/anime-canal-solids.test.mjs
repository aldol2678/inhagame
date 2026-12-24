import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES, WORLD_BOUNDS } from '../src/campus-layout.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { triangulatePolygon } from '../src/reality-adapter.js';
import { campusObstacles, cameraObstaclesNear, cameraSafeFraction, canOccupy, moveAroundObstacles, resolveHeight } from '../src/world-collision.js';

// What nobody walks through while the look is shown, and that nothing of it is left afterwards.
await nullApp();
const [{ addedSolids, createSolids, keptSolids }, { campusNavPolylines }, { CAGES, FENCES, inStadium, side, STAND }, spawn, transit, { createMiniMapDataSource }, { rightWay }] = await Promise.all([
  import('../src/anime-canal/solids.js'), import('../src/navigation/campus-navigation.js'), import('../src/anime-canal/sports-ground.js'),
  import('../src/campus-spawn.js'), import('../src/mobility/transit-runtime.js'), import('../src/minimap/minimap-data.js'), import('../src/anime-canal/hall-back.js')
]);
const all = addedSolids(), y = WALK_SHAPE.footOffset, player = { x: 0, y, z: -118 }, solids = createSolids({ solids: all, getPlayerPosition: () => player });
const middle = ({ polygon }) => polygon.reduce((sum, p) => ({ x: sum.x + p.x / polygon.length, z: sum.z + p.z / polygon.length }), { x: 0, z: 0 });
const inReach = ({ x, z }, rim = 2) => x > WORLD_BOUNDS.minX + rim && x < WORLD_BOUNDS.maxX - rim && z > WORLD_BOUNDS.minZ + rim && z < WORLD_BOUNDS.maxZ - rim;
/** Walks in small steps from one place to another and tells where one arrives. */
function walk(from, to, steps = 60) {
  let at = { ...from };
  for (let k = 0; k < steps; k++) at = { ...at, ...moveAroundObstacles(at, (to.x - from.x) / steps, (to.z - from.z) / steps) };
  return at;
}

test('without the look the campus has the obstacles it always had', () => {
  assert.equal(campusObstacles({ x: 0, z: 0 }), OBSTACLES);
  solids.setActive(true);
  assert.notEqual(campusObstacles({ x: 0, z: 0 }), OBSTACLES);
  solids.setActive(false);
  assert.equal(campusObstacles({ x: 0, z: 0 }), OBSTACLES);
  const own = OBSTACLES.slice(1);
  assert.equal(campusObstacles({ x: 0, z: 0 }, 0, own), own);
});

test('every new obstacle is a sound outline, and none lies in the way of a route, a stop or a place of the game', () => {
  assert.ok(all.length > 600);
  for (const { id, polygon, minY, maxY } of all) { assert.doesNotThrow(() => triangulatePolygon(polygon), id); assert.ok(maxY > minY && Number.isFinite(minY + maxY), id); }
  assert.equal(new Set([...OBSTACLES, ...all].map(({ id }) => id)).size, new Set(OBSTACLES.map(({ id }) => id)).size + all.length);
  const free = (p, what) => { const solid = all.find(({ polygon, minY }) => minY < .5 && polygonOverlap(p.x, p.z, polygon, WALK_SHAPE.radius)); assert.equal(solid, undefined, `${what} at ${p.x}, ${p.z} in ${solid?.id}`); };
  // The road behind 본관 is walked where the look draws it.
  for (const { id, points } of campusNavPolylines()) { const way = rightWay(points.map(({ x, z }) => [x, z])).map(([x, z]) => ({ x, z })); for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], many = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .25);
    for (let k = 0; k <= many; k++) free({ x: a.x + (b.x - a.x) * k / many, z: a.z + (b.z - a.z) * k / many }, id);
  } }
  for (const [name, p] of Object.entries(spawn)) if (Number.isFinite(p?.x + p?.z)) free(p, name);
  for (const { id, x, z, platform } of transit.SHUTTLE_ROUTE.stations) { free({ x, z }, id); free(platform, id); }
  const places = createMiniMapDataSource().poiRegistry().list({ includeHidden: true });
  assert.ok(places.length > 8);
  for (const place of places) free(place, place.poiId);
});

test('houses and fences hold people back while the look is shown, and let them pass afterwards', () => {
  const house = all.find(solid => solid.id.endsWith('_0') && solid.minY === 0 && inReach(middle(solid), 12) && polygonOverlap(middle(solid).x, middle(solid).z, solid.polygon) && !OBSTACLES.some(({ polygon }) => polygon && polygonOverlap(middle(solid).x, middle(solid).z, polygon, 6)));
  const inside = { ...middle(house), y };
  const [a] = [house.polygon[0]], away = { x: a.x + (a.x - inside.x) * .8, z: a.z + (a.z - inside.z) * .8, y };
  assert.ok(canOccupy(inside));
  solids.setActive(true);
  assert.ok(!canOccupy(inside) && !polygonOverlap(walk(away, inside).x, walk(away, inside).z, house.polygon, WALK_SHAPE.radius - .01));
  assert.ok(cameraSafeFraction([away.x, 1.2, away.z], [inside.x, 1.2, inside.z]) < 1);
  assert.equal(resolveHeight({ ...inside, y: house.maxY + 3 }, 1), house.maxY + WALK_SHAPE.footOffset);
  assert.ok(cameraObstaclesNear(inside, 5).includes(house) && cameraObstaclesNear({ x: inside.x + 70, z: inside.z }, 80).includes(house));
  solids.setActive(false);
  assert.ok(canOccupy(inside) && Math.hypot(walk(away, inside).x - inside.x, walk(away, inside).z - inside.z) < .01);
});

test('the few obstacles near a place give the same answers as all of them', () => {
  const whole = [...keptSolids(OBSTACLES), ...all], wide = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, deep = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  solids.setActive(true);
  let blocked = 0, held = 0;
  for (let i = 0; i < 700; i++) {
    const p = { x: WORLD_BOUNDS.minX + (i * 97.3) % wide, z: WORLD_BOUNDS.minZ + (i * 61.7) % deep, y: i % 5 ? y : y + (i % 11) }, turn = i * 2.4, far = i % 9 ? 6 : 40;
    const free = canOccupy(p, WALK_SHAPE, whole);
    assert.equal(canOccupy(p), free);
    const [dx, dz] = [Math.cos(turn) * 1.5, Math.sin(turn) * 1.5], step = moveAroundObstacles(p, dx, dz, whole);
    assert.deepEqual(moveAroundObstacles(p, dx, dz), step);
    assert.equal(resolveHeight(p, p.y - 2), resolveHeight(p, p.y - 2, undefined, whole));
    const eye = [p.x, 1.4, p.z], camera = [p.x + Math.cos(turn) * far, 3, p.z + Math.sin(turn) * far];
    // The camera's test sees slim outlines longer than they are, so an obstacle far away can stop it for nothing. That may only get less.
    // The gate has a rule of its own that asks for the default list.
    if (Math.hypot(p.x + 2, p.z + 100) > 40) {
      const touched = cameraObstaclesNear({ x: (eye[0] + camera[0]) / 2, z: (eye[2] + camera[2]) / 2 }, far / 2, whole), seen = cameraSafeFraction(eye, camera);
      assert.ok(seen >= cameraSafeFraction(eye, camera, whole) && seen <= cameraSafeFraction(eye, camera, touched), `${p.x}, ${p.z}`);
    }
    blocked += !free; held += Math.hypot(step.x - p.x - dx, step.z - p.z - dz) > 1e-6;
  }
  assert.ok(blocked > 60 && held > 20, `${blocked} blocked, ${held} held`);
  assert.equal(campusObstacles({ x: 10, z: 10 }), campusObstacles({ x: 11, z: 12 }));
  assert.ok(campusObstacles({ x: 10, z: 10 }).length < OBSTACLES.length / 4);
  solids.setActive(false);
});

test('one can walk under a house on pillars, through the gates of the fences and into the stadium', () => {
  solids.setActive(true);
  const on = all.filter(({ id }) => id.endsWith('_1')).map(({ id, polygon }) => ({ polygon, pillars: all.filter(solid => solid.id.startsWith(id.slice(0, -1)) && /_[2-9]$/.test(solid.id)) }));
  assert.ok(on.length > 40);
  // The outline of the ground floor goes corner, side, back, back, side, corner around the place for cars.
  let entered = 0;
  for (const { polygon } of on) {
    const back = polygon.findIndex((p, i) => { const q = polygon[(i + 1) % polygon.length], r = polygon[(i + 2) % polygon.length], s = polygon[(i + 3) % polygon.length]; return Math.abs((q.x - p.x) * (r.x - q.x) + (q.z - p.z) * (r.z - q.z)) < 1e-6 && Math.abs((q.x - p.x) + (s.x - r.x)) < 1e-6 && Math.abs((q.z - p.z) + (s.z - r.z)) < 1e-6; });
    if (back < 0) continue;
    const [p, q, r, s] = [0, 1, 2, 3].map(k => polygon[(back + k) % polygon.length]), t = .3, mix = (a, b) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y }), door = mix(p, s), wall = mix(q, r), deep = Math.hypot(q.x - p.x, q.z - p.z);
    const start = { x: door.x + (door.x - wall.x) / deep * .8, z: door.z + (door.z - wall.z) / deep * .8, y };
    if (!canOccupy(start)) continue;
    const end = walk(start, wall), way = Math.hypot(end.x - door.x, end.z - door.z);
    if (way > deep - WALK_SHAPE.radius - .1 && way < deep) entered++;
  }
  assert.ok(entered > 20, `${entered} entered`);
  for (const { from, to, gates } of FENCES) {
    const wall = side(from, to), across = u => [{ ...wall.at(u, .9), y }, { ...wall.at(u, -.9), y }];
    for (const [a, b] of gates) { const [p, q] = across((a + b) / 2), end = walk(p, q); assert.ok(Math.hypot(end.x - q.x, end.z - q.z) < .05, `gate at ${from}`); }
    const closed = [.6, wall.length - .6].find(u => gates.every(([a, b]) => u < a - .5 || u > b + .5)), [p, q] = across(closed), end = walk(p, q);
    assert.ok((end.x - wall.at(0).x) * wall.out.x + (end.z - wall.at(0).z) * wall.out.z > .2, `fence at ${from}`);
  }
  const [x, z] = inStadium((STAND[0][0] + STAND[0][1]) / 2, STAND[1][0] - 1);
  assert.ok(canOccupy({ x, z, y: y - .9 }) && CAGES.length === 2);
  solids.setActive(false);
});

test('whoever stands in a house when the look begins walks out of it first', () => {
  const house = all.find(solid => solid.id.endsWith('_0') && solid.minY === 0 && inReach(middle(solid), 12) && polygonOverlap(middle(solid).x, middle(solid).z, solid.polygon));
  Object.assign(player, middle(house));
  solids.setActive(true);
  assert.ok(!campusObstacles(player).includes(house));
  solids.follow();
  assert.ok(!campusObstacles(player).includes(house), 'still inside');
  Object.assign(player, { x: 0, z: -118 });
  solids.follow();
  assert.ok(campusObstacles(middle(house)).includes(house));
  solids.destroy();
  assert.equal(campusObstacles(player), OBSTACLES);
});

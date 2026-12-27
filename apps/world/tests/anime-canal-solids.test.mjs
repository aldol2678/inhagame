import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES, WORLD_BOUNDS } from '../src/campus-layout.js';
import { overPondWater } from '../src/landmark-detail-layout.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { triangulatePolygon } from '../src/reality-adapter.js';
import { studentCampusGroundHeight } from '../src/student-center-runtime.js';
import { hallAt } from '../src/anime-canal/student-hall.js';
import { STAIR_WAY, WALK_PART } from '../src/anime-canal/student-yard.js';
import { campusObstacles, cameraObstaclesNear, cameraSafeFraction, canOccupy, moveAroundObstacles, resolveHeight } from '../src/world-collision.js';

// What nobody walks through while the look is shown, and that nothing of it is left afterwards.
await nullApp();
const [{ addedSolids, createSolids, keptSolids }, { campusNavPolylines }, { CAGES, FENCES, inStadium, side, STAND }, spawn, transit, { createMiniMapDataSource }, { rightWay }, { fiveWay }, { createWorldResumeStore, validateResumeRecord }, { ownGroundHeight, roadviewGroundHeight }] = await Promise.all([
  import('../src/anime-canal/solids.js'), import('../src/navigation/campus-navigation.js'), import('../src/anime-canal/sports-ground.js'),
  import('../src/campus-spawn.js'), import('../src/mobility/transit-runtime.js'), import('../src/minimap/minimap-data.js'), import('../src/anime-canal/hall-back.js'), import('../src/anime-canal/five-front.js'),
  import('../src/lobby/world-resume.js'), import('../src/roadview-layout.js')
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
  const isAt = ([x, z], place) => { const p = hallAt(...place); return Math.hypot(p.x - x, p.z - z) < .1; }, pairOf = place => { const { x, z } = hallAt(...place); return [x, z]; };
  const aroundStair = way => way.flatMap((p, i) => i && isAt(way[i - 1], WALK_PART[0]) && isAt(p, WALK_PART[1]) ? [...STAIR_WAY.slice(1, -1).map(pairOf), p] : [p]);
  // The road behind 본관 and the lane before 5호관 are walked where the look draws them, and the walk to the back gate begins round the foot of the stair of 학생회관, as the guide leads there.
  assert.ok(campusNavPolylines().some(({ points }) => aroundStair(points.map(({ x, z }) => [x, z])).length === points.length + STAIR_WAY.length - 2));
  // Those through the place where 정석 really stands are none any more; the guide leads over its terrace instead (anime-canal-map.test.mjs).
  for (const { id, points } of campusNavPolylines()) if (!/^(garden_library|library_front_link)/.test(id)) { const way = aroundStair(fiveWay(rightWay(points.map(({ x, z }) => [x, z])))).map(([x, z]) => ({ x, z })); for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], many = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .25);
    for (let k = 0; k <= many; k++) free({ x: a.x + (b.x - a.x) * k / many, z: a.z + (b.z - a.z) * k / many }, id);
  } }
  for (const [name, p] of Object.entries(spawn)) if (Number.isFinite(p?.x + p?.z)) free(p, name);
  for (const { id, x, z, platform } of transit.SHUTTLE_ROUTE.stations) { free({ x, z }, id); free(platform, id); }
  const places = createMiniMapDataSource().poiRegistry().list({ includeHidden: true });
  assert.ok(places.length > 8);
  // The marker of 정석 lies in the house, as ever; where the look shows it, the maps put it in the middle (anime-canal-map.test.mjs).
  const [library, ...others] = places.toSorted((a, b) => (b.poiId === 'poi.jungseok') - (a.poiId === 'poi.jungseok')); assert.equal(library.poiId, 'poi.jungseok');
  for (const place of others) free(place, place.poiId);
  for (const list of [OBSTACLES, all]) assert.deepEqual(list.filter(({ polygon, minY, maxY }) => polygon && minY < .5 && maxY > .1 && polygonOverlap(library.x, library.z, polygon, WALK_SHAPE.radius)).map(({ id }) => id), [list === all ? 'bldg_jungseok_placed' : 'bldg_jungseok']);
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
  // While the look is shown the camera is kept out of every outline itself, not of the empty ground behind its corners.
  const outlined = solid => solid.polygon ? { ...solid, finite: true } : solid, whole = [...keptSolids(OBSTACLES).map(outlined), ...all], wide = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, deep = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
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
    const touched = cameraObstaclesNear({ x: (eye[0] + camera[0]) / 2, z: (eye[2] + camera[2]) / 2 }, far / 2, whole), seen = cameraSafeFraction(eye, camera);
    assert.ok(seen === cameraSafeFraction(eye, camera, whole) && seen === cameraSafeFraction(eye, camera, touched), `${p.x}, ${p.z}`);
    blocked += !free; held += Math.hypot(step.x - p.x - dx, step.z - p.z - dz) > 1e-6;
  }
  assert.ok(blocked > 60 && held > 20, `${blocked} blocked, ${held} held`);
  assert.equal(campusObstacles({ x: 10, z: 10 }), campusObstacles({ x: 11, z: 12 }));
  assert.ok(campusObstacles({ x: 10, z: 10 }).length < OBSTACLES.length / 4);
  solids.setActive(false);
});

test('a thin trunk pulls the camera in only when it stands between the camera and the player', () => {
  const trunks = OBSTACLES.filter(({ id }) => id?.startsWith('inkyung_trunk_')), distance = 5, looks = Array.from({ length: 48 }, (_, k) => k * Math.PI / 24);
  assert.equal(trunks.length, 11);
  /** How many of all directions, seen from places 1.3 beside the trunks, bring the camera nearer than 1.6 without a trunk in the way, and with one. */
  const pulled = () => {
    let empty = 0, behind = 0;
    for (const { center } of trunks) for (let k = 0; k < 12; k++) for (const look of looks) {
      const a = k * Math.PI / 6, eye = [center.x + Math.cos(a) * 1.3, 1.15, center.z + Math.sin(a) * 1.3], to = [eye[0] + Math.cos(look) * distance, 2.6, eye[2] + Math.sin(look) * distance];
      const along = (center.x - eye[0]) * Math.cos(look) + (center.z - eye[2]) * Math.sin(look), aside = Math.abs((center.x - eye[0]) * Math.sin(look) - (center.z - eye[2]) * Math.cos(look));
      if (cameraSafeFraction(eye, to, trunks.filter(t => t.center === center).map(t => campusObstacles(center, 2).find(({ id }) => id === t.id) ?? t)) * distance >= 1.6) continue;
      if (along > 0 && aside < .55) behind++; else empty++;
    }
    return { empty, behind };
  };
  solids.setActive(true);
  try { const { empty, behind } = pulled(); assert.equal(empty, 0); assert.ok(behind > 400, `${behind}`); } finally { solids.setActive(false); }
  assert.ok(OBSTACLES.every(({ finite }) => !finite));      // the game's own list stays as it is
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
  // The look is there from the start screen on: „이어하기" then sets people down where they left, which may be in a house by now.
  Object.assign(player, middle(house));
  solids.follow();
  assert.ok(!campusObstacles(player).includes(house), 'set down inside');
  const out = { x: Math.max(...house.polygon.map(p => p.x)) + 1, z: player.z };
  assert.ok(Math.hypot(walk({ ...player, y }, out, 200).x - out.x) < .01, 'and free to leave');
  for (let k = 1; k <= 200; k++) { player.x += (out.x - player.x) / (201 - k); solids.follow(); }
  assert.ok(campusObstacles(player).includes(house), 'which closes behind them');
  solids.destroy();
  assert.equal(campusObstacles(player), OBSTACLES);
});

test('whoever goes on at a place kept long ago begins beside what stands there today, on the ground as it is now', () => {
  const man = { x: 0, y, z: -98 }, lobby = { ...man }, down = createSolids({ solids: all, getPlayerPosition: () => man, setPlayerPosition: (x, y, z) => Object.assign(man, { x, y, z }) });
  /** The lobby lets somebody go on at a place; gives back where the first picture shows them. */
  const goOn = (x, z, at = y + ownGroundHeight(x, z), onCampus = true) => { Object.assign(man, { x: 0, y, z: 200 }); down.follow(null, 0, false); Object.assign(man, { x, y: at, z }); down.follow(null, 0, onCampus); return { ...man, off: Math.hypot(man.x - x, man.z - z) }; };
  const stands = p => canOccupy(p) && Math.abs(p.y - y - (studentCampusGroundHeight(p.x, p.z, p.y - y) ?? roadviewGroundHeight(p.x, p.z))) < 1e-9;
  const untouched = ({ off, y: now }, at = y) => off === 0 && now === at;
  /** How far the camera gets from somebody before a wall holds it, in the worst of twelve directions, or in the best. */
  const camera = (p, pick = Math.min) => pick(...Array.from({ length: 12 }, (_, k) => { const a = k / 6 * Math.PI, eye = [p.x, p.y - .35, p.z], to = [p.x + Math.sin(a) * 3, eye[1] + 1.2, p.z + Math.cos(a) * 3]; return cameraSafeFraction(eye, to) * Math.hypot(3, 1.2); }));
  // Before the look stands there nobody is moved, and neither is whoever waits in the lobby.
  assert.ok(untouched(goOn(134.37, 10.23)));
  Object.assign(man, lobby); down.setActive(true); down.follow(null, 0, true);
  assert.deepEqual(man, lobby);
  // In the low wall of the ramp before 학생회관, as it was found.
  assert.equal(validateResumeRecord({ version: 1, x: 134.37, y: 1.15, z: 10.23, yawDeg: 0, cameraYaw: 0, savedAt: 1 }).state, 'VALID');
  assert.ok(!canOccupy({ x: 134.37, y: y + roadviewGroundHeight(134.37, 10.23), z: 10.23 }));
  const ramp = goOn(134.37, 10.23, 1.15);
  assert.ok(stands(ramp) && ramp.off > 0 && ramp.off < 3, JSON.stringify(ramp));
  assert.ok(camera(ramp) > .6, 'and sees themselves, whichever way the camera looks');
  // In a light well behind 본관, where there is room but no way out; and where all is solid under the terrace of 학생회관.
  const well = goOn(36.9, 22.4), deck = goOn(140.9, -3.6);
  assert.ok(canOccupy({ x: 36.9, y: y + roadviewGroundHeight(36.9, 22.4), z: 22.4 }) && stands(well) && well.off > 0 && well.off < 4, JSON.stringify(well));
  assert.ok(stands(deck) && deck.off === 0 && deck.y > y + 1.5, JSON.stringify(deck));
  // Right beside the new wall there is room, but the camera would be pushed into whoever stands there: half a step is enough.
  const beside = { x: 133.7, y: y + roadviewGroundHeight(133.7, 9.6), z: 9.6 }, back = goOn(133.7, 9.6);
  assert.ok(canOccupy(beside) && camera(beside, Math.max) < .6 && stands(back) && camera(back, Math.max) > 2 && back.off < .5, JSON.stringify(back));
  // Wherever else a visit may have ended: nobody overlaps anything, floats or sinks.
  let places = 0, moved = 0;
  for (let x = WORLD_BOUNDS.minX + 5; x < WORLD_BOUNDS.maxX; x += 13) for (let z = WORLD_BOUNDS.minZ + 5; z < WORLD_BOUNDS.maxZ; z += 13) {
    if (overPondWater(x, z) || !canOccupy({ x, y: y + ownGroundHeight(x, z), z }, WALK_SHAPE, OBSTACLES)) continue;
    const p = goOn(x, z); places++; if (p.off) moved++;
    assert.ok(stands(p) && p.off < 24, `${x} ${z}: ${JSON.stringify(p)}`);
  }
  assert.ok(places > 700 && moved > places * .05 && moved < places * .25, `${moved} of ${places}`);
  // The rooms of 학생회관 are the game's, a boat is no place to be moved from, and other spaces have places of their own.
  const room = [], water = [];
  for (let x = 100; x < 175; x += 1.7) for (let z = -40; z < 60; z += 1.7) { if (studentCampusGroundHeight(x, z, 0) !== null) room.push([x, z]); if (overPondWater(x, z)) water.push([x, z]); }
  assert.ok(room.length > 50 && water.length > 50);
  for (const [x, z] of [...room, ...water].filter((_, i) => i % 9 === 0)) assert.ok(untouched(goOn(x, z, y), y), `${x} ${z}`);
  assert.ok(untouched(goOn(134.37, 10.23, 1.15, false), 1.15));
  // The rule sees who is set down more than six units off. The lobby stands before the gate: nothing around it is new.
  Object.assign(man, lobby); down.follow(null, 0, true);
  for (let r = .5; r <= 6; r += .5) for (let k = 0; k < 40; k++) {
    const x = r * Math.cos(k / 20 * Math.PI), z = -98 + r * Math.sin(k / 20 * Math.PI);
    if (canOccupy({ x, y: y + ownGroundHeight(x, z), z }, WALK_SHAPE, OBSTACLES)) assert.ok(canOccupy({ x, y, z }) && roadviewGroundHeight(x, z) === ownGroundHeight(x, z), `${x} ${z}`);
  }
  // The look comes late: whoever stands there steps aside with it, whoever flies or sits does not.
  for (const [at, moves] of [[1.15, true], [6, false], [1.02, false]]) {
    down.setActive(false); Object.assign(man, { x: 134.37, y: at, z: 10.23 }); down.setActive(true); down.follow(null, 0, true);
    assert.equal(man.x !== 134.37, moves, `at ${at}`);
  }
  down.setActive(false);
  assert.ok(untouched(goOn(134.37, 10.23)));
  assert.equal(campusObstacles(man), OBSTACLES);
});

test('a long fence holds the camera where it stands, not in the empty ground in line with it', () => {
  let looked = 0;
  for (const fence of all) {
    if (!fence.id.startsWith('sports_fence') || fence.maxY < 2) continue;
    const [p, q] = fence.polygon.map((a, k) => [a, fence.polygon[(k + 1) % fence.polygon.length]]).sort((a, b) => Math.hypot(b[1].x - b[0].x, b[1].z - b[0].z) - Math.hypot(a[1].x - a[0].x, a[1].z - a[0].z))[0];
    const long = Math.hypot(q.x - p.x, q.z - p.z), at = away => [q.x + (q.x - p.x) / long * away, y + .3, q.z + (q.z - p.z) / long * away];
    if (long < 8) continue;
    looked++;
    assert.equal(cameraSafeFraction(at(1.5), at(5), undefined, [fence]), 1, `${fence.id}: nothing behind whoever looks along it`);
    assert.ok(cameraSafeFraction(at(1.5), at(-2), undefined, [fence]) < .5, `${fence.id}: held where it stands`);
  }
  assert.ok(looked >= 5, `${looked} long fences`);
});
test('a visit that ends on ground the look has raised, or where today a house stands, can be taken up again', () => {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  let now = 1e4; const store = createWorldResumeStore({ storage, clock: { now: () => now } }), place = { id: 'here', displayName: 'here' };
  const stop = (x, z) => { now += 5000; Object.assign(player, { x, z }); return store.maybeSave({ position: { x, z, y: y + roadviewGroundHeight(x, z) }, place, grounded: true }); };
  /** The next visit reads the place before the look is there. */
  const next = () => { solids.setActive(false); const { state, record } = store.read(); solids.setActive(true); return state === 'VALID' ? [record.x, record.z, record.y] : state; };
  solids.setActive(true);
  // Before 정석, on the stepped way beside it, behind 본관, and on the canal's road, where the ground is as ever.
  for (const [x, z] of [[-28, -22], [-8, 6], [-31, -30], [82, 5], [0, -76]]) {
    assert.ok(z === -76 || Math.abs(roadviewGroundHeight(x, z) - ownGroundHeight(x, z)) > .35, `${x} ${z}`);
    assert.ok(stop(x, z), `${x} ${z} is kept`);
    assert.deepEqual(next(), [x, z, y + ownGroundHeight(x, z)]);
  }
  // Where 로스쿨관 stands today one can walk in the look: the last place that will do is kept.
  assert.ok(canOccupy({ x: -47, y, z: -47 }) && !canOccupy({ x: -47, y, z: -47 }, WALK_SHAPE, OBSTACLES));
  assert.equal(stop(-47, -47), false);
  assert.deepEqual(next(), [0, -76, y]);
  solids.setActive(false);
  // Without the look nothing is any different.
  assert.ok(stop(4, -80));
  assert.deepEqual(next(), [4, -80, y]);
  solids.setActive(false);
});

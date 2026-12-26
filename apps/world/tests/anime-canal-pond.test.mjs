import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { FISHING_SPOTS } from '../src/activity/fishing-spots.js';
import { distanceToInkyungPondShore, isInsideInkyungPond } from '../src/ambient-ducks-state.js';
import { GAZEBO, gazeboGroundHeight } from '../src/landmark-detail-layout.js';
import { INKYUNG_DOCK } from '../src/mounts/duck-boat-motion.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { edgeFrame, POND_RING, roadviewGroundHeight } from '../src/roadview-layout.js';
import { campusObstacles, canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// 인경호 in the anime look: water, mirrored banks, boulders and duck houses.
// Only the picture changes: the pond of the game stays and nothing blocks anyone.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ besidePond, DUCK_HOUSES, PAVILION, POND_ID, POND_WALLS, POND_WATER_Y }, { paintPondMirror, POND_MIRROR }, { createAnimePond, innerRing, pondSurface }, { createDuckHouses, drift, flatRaft, roofedRaft }, { cloudsOf, growPlants, unpackPlants }, { PLANT_DATA }, { campusLamps }, { buildingOutlines }] =
  await Promise.all(['pond-frame', 'pond-mirror', 'pond', 'duck-houses', 'plant-list', 'plant-data', 'campus-map', 'building-outlines'].map(load));
const plants = growPlants(unpackPlants(Uint8Array.from(Buffer.from(PLANT_DATA, 'base64')))), stones = plants.filter(({ kind }) => kind === 'stones');
const edges = POND_RING.map((_, i) => edgeFrame(POND_RING, i));

test('four walls close round the water, and the picture they carry is full', () => {
  const corner = ({ along, away, reach, from }, u) => ({ x: along.x * (from + u) + away.x * reach, z: along.z * (from + u) + away.z * reach });
  POND_WALLS.forEach((wall, i) => {
    const { along, away, reach, long } = wall, end = corner(wall, long), next = corner(POND_WALLS[(i + 1) % 4], 0);
    assert.ok(Math.abs(along.x * away.x + along.z * away.z) < 1e-9);
    assert.ok(Math.hypot(end.x - next.x, end.z - next.z) < 1e-6, 'one wall begins where the last one ends');
    for (const { x, z } of POND_RING) assert.ok(x * away.x + z * away.z < reach - 1, 'the bank lies in front of its wall');
  });
  const { width, rowHeight, rows, span, height, slots } = POND_MIRROR, data = paintPondMirror({ plants, lamps: campusLamps(), prisms: buildingOutlines() });
  assert.equal(data.length, width * rowHeight * rows * 4);
  const cover = (wall, y) => {
    const j = (wall.row + 1) * rowHeight - 1 - Math.floor(y / height * rowHeight), from = Math.ceil(wall.start / span * width), to = Math.floor((wall.start + wall.long) / span * width);
    let full = 0;
    for (let i = from; i < to; i++) if (data[(j * width + i) * 4 + 3] > 200) full++;
    return full / (to - from);
  };
  for (const wall of POND_WALLS) {
    assert.ok(cover(wall, .2) > .98, 'grass at the foot');
    assert.ok(cover(wall, 1.9) > (wall.long > 40 ? .7 : .3), 'crowns stand behind every bank');
  }
  assert.ok(POND_WALLS.filter(wall => cover(wall, height - .1) < .3).length >= 2, 'the sky stays open above the trees where no house stands');
  // The pavilion and both kinds of rafts have small pictures of their own, reaching neither the sides nor the top.
  for (let slot = 0; slot < 3; slot++) {
    const size = width / slots, at = (i, j) => data[(((rows - 1) * rowHeight + j) * width + slot * size + i) * 4 + 3];
    let any = 0;
    for (let j = 0; j < rowHeight; j++) { assert.equal(at(0, j) + at(size - 1, j), 0); for (let i = 0; i < size; i++) any += at(i, j) > 0; }
    for (let i = 0; i < size; i++) assert.equal(at(i, 0), 0);
    assert.ok(any > 200, `slot ${slot}`);
  }
});

test('the water keeps the outline and the height of the pond people know', () => {
  const { positions, shore, indices } = pondSurface(), ring = innerRing(POND_RING, 1.4), area = points => Math.abs(points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p.x * q.z - q.x * p.z; }, 0)) / 2;
  for (const p of ring) assert.ok(isInsideInkyungPond(p) && distanceToInkyungPondShore(p) > 1.3);
  assert.ok(positions.every((v, i) => i % 3 !== 1 || v === POND_WATER_Y));
  assert.deepEqual(shore, [...POND_RING.map(() => 0), ...ring.map(() => 1)]);
  let covered = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => ({ x: positions[indices[t + k] * 3], z: positions[indices[t + k] * 3 + 2] }));
    covered += area([a, b, c]);
  }
  assert.ok(Math.abs(covered - area(POND_RING)) < .01, 'no hole and no overlap');
});

test('boulders stand in the edge of the water and leave the dock, the boats and the fishing places free', () => {
  assert.ok(stones.filter(p => isInsideInkyungPond(p)).length > 40);
  // Nobody comes nearer to the water than .3. Boulders that reach further out are low: one steps over them.
  for (const stone of stones) for (const { x, z, r, y, v } of cloudsOf(stone)) {
    const reach = isInsideInkyungPond({ x, z }) ? r - distanceToInkyungPondShore({ x, z }) : besidePond(x, z, 1) ? Math.max(...edges.map(edge => { const { u, out } = edge.local({ x, z }); return u > 0 && u < edge.length && out < 1 ? out : 0; })) + r : 9;
    assert.ok(reach < .5 || y + v < .36, `${(y + v).toFixed(2)} high, ${reach.toFixed(2)} beyond the bank at ${stone.x}, ${stone.z}`);
  }
  const { shore: dock, spawn: boat } = INKYUNG_DOCK, floats = FISHING_SPOTS.map(({ position: { x, z }, facingYaw }) => ({ x: x + Math.sin(facingYaw) * 2.3, z: z + Math.cos(facingYaw) * 2.3 }));
  for (const [place, free] of [[dock, .85], [boat, 1.4], ...floats.map(p => [p, .5])])
    for (const stone of stones) assert.ok(cloudsOf(stone).every(({ x, z, r }) => Math.hypot(x - place.x, z - place.z) - r > free - .1), `${stone.x}, ${stone.z} at ${JSON.stringify(place)}`);
});

test('one comes into the pavilion over its bridge from the shore, its railing holds, and the lights hang in its lantern', async () => {
  const [{ createSolids }, { isOldPavilion, LANTERN, pavilionSolids }, { createAnimeLamps }] = await Promise.all(['solids', 'pond-pavilion', 'lamps'].map(load));
  const { x, z } = GAZEBO.center, foot = WALK_SHAPE.footOffset, player = { x: x - 6, y: foot, z }, solids = createSolids({ getPlayerPosition: () => player });
  /** Small steps towards a place; on the way nobody climbs more than a step at once. */
  const walk = (to, highest = .12) => {
    for (let k = 0; k < 400; k++) {
      const [dx, dz] = [to.x - player.x, to.z - player.z], far = Math.hypot(dx, dz), step = Math.min(.05, far), before = roadviewGroundHeight(player.x, player.z);
      if (far < .02) return;
      Object.assign(player, moveAroundObstacles({ ...player }, dx / far * step, dz / far * step));
      player.y = foot + roadviewGroundHeight(player.x, player.z);
      assert.ok(Math.abs(player.y - foot - before) < highest, `a step of ${player.y - foot - before} at ${player.x}, ${player.z}`);
    }
  };
  solids.setActive(true);
  assert.equal(campusObstacles({ x, z }).some(isOldPavilion), false);
  walk({ x, z });
  assert.ok(Math.hypot(player.x - x, player.z - z) < .03, 'inside');
  assert.equal(roadviewGroundHeight(player.x, player.z), GAZEBO.height);
  // Towards the water on every side but the one of the bridge.
  for (const turn of [0, 1, 2, 4, 5]) {
    Object.assign(player, { x, y: foot + GAZEBO.height, z });
    const a = turn * Math.PI / 3, to = { x: x + Math.cos(a) * 4, z: z + Math.sin(a) * 4 };
    walk(to);
    const gone = Math.hypot(player.x - x, player.z - z);
    assert.ok(gone > .8 && gone < PAVILION.posts, `held ${gone.toFixed(2)} from the middle`);
  }
  Object.assign(player, { x, y: foot + GAZEBO.height, z });
  walk({ x: x - 6, z });
  assert.ok(player.x < x - 5.9, 'out again');
  // On the bridge the picture and the steps of the game agree; beyond the railing one stands in the water.
  for (let u = GAZEBO.entryStart + .05; u < -PAVILION.ledge; u += .1) assert.equal(roadviewGroundHeight(x + u, z), gazeboGroundHeight(x + u, z));
  assert.ok(roadviewGroundHeight(x + 2.2, z) < 0 && canOccupy({ x: x + 2.2, y: foot - .24, z }));
  for (const { polygon } of pavilionSolids()) assert.ok(polygon.every(p => Math.hypot(p.x - x, p.z - z) < PAVILION.eaves + .1));
  solids.setActive(false);
  assert.equal(campusObstacles({ x, z }).filter(isOldPavilion).length, 8);
  assert.equal(roadviewGroundHeight(x + 2.2, z), GAZEBO.height);
  // The eight small lights of the game move into the lantern under the roof and back again.
  const lights = Array.from({ length: 8 }, (_, k) => { const light = new pc.Entity(`inkyung_gazebo_fixture_${k}`); light.setLocalPosition(x + k, 3.04, z - k); app.root.addChild(light); return light; }), places = () => lights.map(light => light.getLocalPosition().toString()), before = places();
  const lamps = createAnimeLamps({ app });
  lamps.setActive(true);
  for (const light of lights) { const p = light.getLocalPosition(); assert.ok(Math.hypot(p.x - x, p.z - z) < .12 && Math.abs(p.y - LANTERN.y) < .05 && p.y < PAVILION.eave); }
  lamps.setActive(false);
  assert.deepEqual(places(), before);
  lamps.destroy(); for (const light of lights) light.destroy();
  assert.ok(polygonOverlap(x, z, GAZEBO.ring));
});

test('what grows at the water stands on its bank', async () => {
  const [{ BANK_ROWS, bankHeight, BRINK, toPond }, { loadLiftField }] = await Promise.all(['pond-bank', 'lift'].map(load)), ground = loadLiftField().heightAt;
  const raised = growPlants(unpackPlants(Uint8Array.from(Buffer.from(PLANT_DATA, 'base64'))), { hills: true, groundAt: ground });
  let count = 0;
  for (const { x, z, y, kind } of raised) {
    const { out } = toPond(x, z);
    if (out > BRINK || out < BANK_ROWS.at(-1)) continue;
    count++;
    assert.ok(Math.abs(y + ground(x, z) - bankHeight(x, z, ground)) < .06, `${kind} at ${x}, ${z}`);
  }
  assert.ok(count > 60, `${count} at the bank`);
});

test('the duck houses give way to boats, stay in the water and come home', () => {
  for (const { x, z } of DUCK_HOUSES) {
    assert.ok(distanceToInkyungPondShore({ x, z }) > 2);
    assert.ok(Math.hypot(x - PAVILION.x, z - PAVILION.z) > 6);
  }
  // A boat sails straight through each of them, from eight sides.
  for (const home of DUCK_HOUSES) for (let k = 0; k < 8; k++) {
    const way = { x: Math.cos(k * Math.PI / 4), z: Math.sin(k * Math.PI / 4) };
    let raft = { x: home.x, z: home.z }, least = Infinity;
    for (let s = -8; s < 8; s += 2.2 / 30) {
      const boat = { x: home.x + way.x * s, z: home.z + way.z * s };
      if (!isInsideInkyungPond(boat) || distanceToInkyungPondShore(boat) < 1.3) continue;
      raft = drift(raft, home, [{ ...boat, reach: 1.75 }], 1 / 30);
      least = Math.min(least, Math.hypot(raft.x - boat.x, raft.z - boat.z));
      assert.ok(isInsideInkyungPond(raft) && distanceToInkyungPondShore(raft) > .9);
      assert.ok(Math.hypot(raft.x - home.x, raft.z - home.z) < 3.5);
    }
    assert.ok(least > 1.3, `${least.toFixed(2)} from the side ${k}`);
    for (let t = 0; t < 40; t += 1 / 30) raft = drift(raft, home, [], 1 / 30);
    assert.ok(Math.hypot(raft.x - home.x, raft.z - home.z) < .01);
  }
  for (const raft of [roofedRaft(), flatRaft()]) assert.ok(raft.indices.length / 3 < 260, 'small enough to draw three of them');
});

test('switching the look off brings back the pond of today', () => {
  const old = new pc.Entity(POND_ID);
  old.addComponent('render', { type: 'plane' });
  app.root.addChild(old);
  const layers = [...old.render.layers], material = new pc.StandardMaterial();
  const pond = createAnimePond({ app, picture: paintPondMirror({ plants, lamps: campusLamps(), prisms: buildingOutlines() }), material, groundAt: () => 0 }), water = app.root.findByName('AnimePondWater'), houses = app.root.findByName('AnimeCanalDuckHouses');
  assert.equal(water.enabled, false);
  pond.setActive(true);
  assert.equal(water.enabled && houses.enabled, true);
  assert.notDeepEqual([...old.render.layers], layers, 'today\'s water leaves the camera');
  assert.equal(old.enabled, true, 'the pond itself stays where it is');
  const boat = new pc.Entity('Parked_DuckBoat');
  boat.setPosition(DUCK_HOUSES[0].x + .5, 0, -DUCK_HOUSES[0].z);
  app.root.addChild(boat);
  for (let i = 0; i < 90; i++) pond.follow({ eye: { x: 112, y: 2, z: 8 } }, 1 / 30);
  assert.ok(Math.hypot(pond.houses.rafts[0].x - boat.getPosition().x, pond.houses.rafts[0].z - DUCK_HOUSES[0].z) > 1.2, 'the boat pushed it aside');
  pond.setActive(false);
  assert.deepEqual([...old.render.layers], layers);
  assert.equal(water.enabled || houses.enabled, false);
  pond.destroy();
  assert.equal(app.root.findByName('AnimePondWater'), null);
  assert.equal(app.root.findByName('AnimeCanalDuckHouses'), null);
  old.destroy(); boat.destroy();
});

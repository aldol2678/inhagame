import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/use-vendored-playcanvas.mjs';
import { PULSE_PERIODS, snapshotForPeriod } from '../npc-factory/dev-runtime-state.mjs';
import { loadNpcPopulation } from '../npc-factory/npc-population-loader.mjs';

// Loaded after the hook above: parts of the anime look import the engine.
const [
  { LIFT_DATA }, { liftFieldSteps, unpackSteps }, { PLANT_DATA }, { unpackPlants }, { PLANT_SHAPES }, { addedSolids, keptSolids, raisedWalk }, { finish },
  { OBSTACLES }, { MAIN_GATE_SPAWN }, { DORM_1_CAMPUS_RETURN }, { ARROW_STEP }, { PARKED_ROW, wayThroughYard },
  { LIFE_NODES, LIFE_NODE_KIND, LIFE_PROJECT_BOARD, LIFE_SENIOR, LIFE_WORKBENCH, pushedOffSenior, pushedOutOfProps },
  { PLAYER_ORIGIN_Y, WALK_SHAPE }, { outsideRenderedCorridors }, { ownGroundHeight }, { SEAT_ANCHORS }, { getPlaceZoneAt },
  { LIFE_STEP, step: makeStep }, { placeOfStep, wayTo }, { cameraSafeFraction, canOccupy, moveAroundObstacles },
  { MAIN2_GUIDE_NPC }, { MAIN_GATE_GUESTBOOK }, { MAIN_GATE_CAMPUS_BIKE }, { FISHING_SPOTS }
] = await Promise.all([
  import('../src/anime-canal/lift-data.js'), import('../src/anime-canal/lift-field.js'), import('../src/anime-canal/plant-data.js'), import('../src/anime-canal/plant-list.js'), import('../src/anime-canal/plant-shapes.js'),
  import('../src/anime-canal/solids.js'), import('../src/anime-canal/steps.js'), import('../src/campus-layout.js'), import('../src/campus-spawn.js'), import('../src/dorm1-layout.js'),
  import('../src/life-loop/life-loop-chip.js'), import('../src/life-loop/life-loop-detour.js'), import('../src/life-loop/life-loop-places.js'),
  import('../src/player-dimensions.js'), import('../src/road-pole-clearance.js'), import('../src/roadview-layout.js'), import('../src/seat-anchors.js'), import('../src/place-zone-registry.js'),
  import('../src/life-loop/life-loop-progress.js'), import('../src/life-loop/life-loop-way.js'), import('../src/world-collision.js'),
  import('../npc-factory/main2-guide-contract.mjs'), import('../src/guestbook/guestbook-world.js'), import('../src/mounts/campus-bike-world.js'), import('../src/activity/fishing-spots.js')
]);

// Where the senior of the living club stands, asked of the campus as in life-loop-places.test.mjs: in the
// older look and in the anime look, which have different fences, cars and trees.
const bytes = data => Uint8Array.from(atob(data), letter => letter.charCodeAt(0)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const outline = solid => {
  const xs = solid.polygon?.map(p => p.x) ?? [solid.minX, solid.maxX], zs = solid.polygon?.map(p => p.z) ?? [solid.minZ, solid.maxZ];
  return { solid, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
};
const near = list => list.map(outline).filter(b => b.maxX > -60 && b.minX < 90 && b.maxZ > -156 && b.minZ < -16);
const looks = { today: near(OBSTACLES), anime: near([...keptSolids(OBSTACLES, { hills: true }), ...addedSolids({ hills: true })]) };
const around = (list, { x, z }, r) => list.filter(b => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r).map(b => b.solid);
const spot = LIFE_SENIOR.position;

test('the senior stands on open level ground beside the main gate in both looks', () => {
  assert.deepEqual([spot.x, spot.z, getPlaceZoneAt(spot)?.id], [-10.75, -90.5, 'AREA_MAIN_GATE']);
  const at = { ...spot, y: PLAYER_ORIGIN_Y + ownGroundHeight(spot.x, spot.z) };
  for (const [look, list] of Object.entries(looks)) assert.ok(canOccupy(at, { ...WALK_SHAPE, radius: 1 }, around(list, spot, 4)), `free in the ${look} look`);
  assert.ok(outsideRenderedCorridors(spot, .8), 'off every road, walk and crossing');
  assert.equal(raisedWalk({ hills: true, feet: () => 0 })(spot.x, spot.z), null, 'on no terrace of the anime look');
  const lift = finish((function* () { return yield* liftFieldSteps(yield* unpackSteps(bytes(LIFT_DATA))); })());
  for (const height of [ownGroundHeight, (x, z) => lift.heightAt(x, z)]) {
    const ring = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => height(spot.x + x, spot.z + z));
    assert.ok(Math.max(...ring) - Math.min(...ring) <= .12);
  }
  const crown = Math.min(...unpackPlants(bytes(PLANT_DATA)).map(plant => flat(plant, spot) - PLANT_SHAPES[plant.kind].crown.radius * plant.size));
  assert.ok(crown > 1.5, `${crown.toFixed(2)} from the next tree crown`);
});

test('nobody and nothing of the gate loses its place or its F button to the senior', async () => {
  const root = new URL('../', import.meta.url), population = await loadNpcPopulation({ retryDelays: [],
    fetcher: async url => { const body = readFileSync(new URL(String(url).replace(/^\//, ''), root)); return { ok: true, status: 200, json: async () => JSON.parse(body), arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) }; } });
  const stops = PULSE_PERIODS.flatMap(period => snapshotForPeriod(population.batch, period).actors.map(actor => actor.position).filter(Boolean));
  assert.ok(stops.length > 150 && stops.every(stop => flat(stop, spot) >= 4), 'no stop of a campus character');
  assert.ok(flat(MAIN2_GUIDE_NPC.position, spot) > MAIN2_GUIDE_NPC.releaseRadius + LIFE_SENIOR.release, 'one is never in reach of both people at the gate');
  assert.ok(flat(MAIN_GATE_SPAWN, spot) > LIFE_SENIOR.release + 4 && flat(MAIN_GATE_SPAWN, spot) < 16, 'not at the place of arrival, but in sight of it');
  for (const place of [MAIN_GATE_GUESTBOOK, MAIN_GATE_CAMPUS_BIKE]) assert.ok(flat(place, spot) > place.interactionRadius + LIFE_SENIOR.reach, `${place.id}: ${flat(place, spot).toFixed(1)}`);
  assert.ok(SEAT_ANCHORS.every(seat => flat(seat.position, spot) >= 3) && FISHING_SPOTS.every(place => flat(place.position ?? place, spot) >= 10));
  assert.ok([...LIFE_NODES, LIFE_WORKBENCH, LIFE_PROJECT_BOARD].every(place => flat(place.position, spot) > 25));
});

test('the camera has its room all around whoever talks to the senior', () => {
  const pitch = .376, distance = 3.5, eye = .8;
  for (const [look, list] of Object.entries(looks)) for (let side = 0; side < 8; side++) for (let k = 0; k < 16; k++) {
    const x = spot.x + Math.sin(side * Math.PI / 4) * 1.1, z = spot.z + Math.cos(side * Math.PI / 4) * 1.1, yaw = k * Math.PI / 8, back = Math.cos(pitch) * distance;
    assert.ok(cameraSafeFraction([x, eye, z], [x + Math.sin(yaw) * back, eye + Math.sin(pitch) * distance, z - Math.cos(yaw) * back], around(list, spot, 8)) > .99, `${look} look, side ${side}, camera ${k}`);
  }
});

/** Goes only where the arrow of the chip points, as roughly as it is drawn. */
function followArrow(list, from, step, stride, only = null) {
  const store = { state: { milestones: {} }, held: () => 0, nodeReady: id => !only || id === only, nodeReadyAt: () => 0 }, round = ARROW_STEP * Math.PI / 180;
  let at = { x: from.x, y: PLAYER_ORIGIN_Y, z: from.z };
  for (let gone = 0; gone < 130; gone += stride) {
    const place = placeOfStep(step, { store, position: at, space: 'campus' }), left = flat(at, place.position), way = wayTo(place, at, 0);
    if (left <= place.reach) return { there: true, gone, at };
    const turn = way ? Math.round(way.turn * Math.PI / 180 / round) * round : Math.atan2(place.position.x - at.x, place.position.z - at.z), s = Math.min(stride, left);
    const next = moveAroundObstacles(at, Math.sin(turn) * s, Math.cos(turn) * s, around(list, at, 6)), free = pushedOutOfProps(next, WALK_SHAPE.radius) ?? next;
    at = { ...at, x: free.x, z: free.z };
  }
  return { there: false, at };
}
const front = prop => ({ x: prop.position.x, z: prop.position.z - prop.depth / 2 - .8 });
test('whoever only follows the arrow gets from the gate, the yard and the dormitory to the senior and on to the work', () => {
  const report = makeStep(LIFE_STEP.REPORT, '💬', ''), froms = [MAIN_GATE_SPAWN, DORM_1_CAMPUS_RETURN.position, front(LIFE_WORKBENCH), front(LIFE_PROJECT_BOARD), ...LIFE_NODES.map(node => node.position)];
  const beside = { x: spot.x + 1.2, z: spot.z - 1.2 };
  for (const [look, list] of Object.entries(looks)) for (const stride of [.12, .35, .7, 1.2]) {
    for (const from of froms) {
      const { there, gone, at } = followArrow(list, from, report, stride), what = `${look} look, from ${from.x}, ${from.z} in steps of ${stride}`;
      assert.ok(there, `${what}: ends at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
      assert.ok(gone < flat(from, spot) * 1.35 + 4, `${what}: ${gone.toFixed(0)} long`);
    }
    for (const node of LIFE_NODES) {
      const step = { ...makeStep(LIFE_STEP.SUPPLIES, '🪓', ''), kinds: [node.kind] }, { there, at } = followArrow(list, beside, step, stride, node.nodeId);
      assert.ok(there, `${look} look, from the senior to ${node.nodeId} in steps of ${stride}: ends at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
    }
    for (const id of [LIFE_STEP.CRAFT, LIFE_STEP.PLACE]) assert.ok(followArrow(list, beside, id, stride).there, `${look} look, from the senior: ${id}`);
  }
});

test('the row of cars the arrow leads around is the one that stands there', () => {
  const inside = p => PARKED_ROW.every((a, i) => { const b = PARKED_ROW[(i + 1) % PARKED_ROW.length]; return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x) > -.12 * flat(a, b); });
  const cars = looks.anime.map(b => b.solid).filter(solid => /^car_(4[2-9]|50)$/.test(solid.id ?? ''));
  assert.equal(cars.length, 9);
  for (const car of cars) for (const corner of car.polygon) assert.ok(inside(corner), `${car.id} at ${corner.x}, ${corner.z}`);
  const ore = LIFE_NODES.find(node => node.kind === LIFE_NODE_KIND.ORE).position;
  assert.ok(wayThroughYard(ore, spot).length > 1, 'straight on one would walk into them');
  assert.equal(wayThroughYard(MAIN_GATE_SPAWN, spot).length, 1, 'and from the gate nothing is in the way');
});

test('the steps of an errand know their place outside, in the lobby and in the room', () => {
  const state = { milestones: { firstPlacedAt: 1 }, goal: 'BUILD' }, store = { state, held: () => 0, nodeReady: () => true, nodeReadyAt: () => 0 };
  const name = (id, more, space) => placeOfStep({ ...makeStep(id, '', ''), ...more }, { store, position: spot, space })?.name ?? null;
  assert.deepEqual(['campus', 'ROOM_DORM1_LOBBY', 'ROOM_PERSONAL_BASIC'].map(space => name(LIFE_STEP.REPORT, { quest: 'Q1' }, space)), ['생활동아리 선배', '캠퍼스 출구', '로비 출구']);
  assert.deepEqual(['campus', 'ROOM_DORM1_LOBBY', 'ROOM_PERSONAL_BASIC'].map(space => name(LIFE_STEP.TAKE, { quest: 'Q2' }, space)), ['제1생활관', '내 방 문', '내 방 책상']);
  assert.equal(name(LIFE_STEP.DISPLAY, { quest: 'Q1' }, 'ROOM_PERSONAL_BASIC'), '내 방 책상', 'whatever goal is chosen in the bag');
  assert.equal(name(LIFE_STEP.TAKE, { quest: 'Q1' }, 'ROOM_PERSONAL_BASIC'), null, 'any piece may make room');
  assert.equal(name(LIFE_STEP.PLACE, {}, 'ROOM_PERSONAL_BASIC'), null);
  state.milestones = {};
  assert.equal(name(LIFE_STEP.PLACE, { quest: 'Q1' }, 'ROOM_PERSONAL_BASIC'), null, 'a cushion goes anywhere');
});

test('nobody stands in the senior: one is moved straight back, still near enough to talk', () => {
  const radius = WALK_SHAPE.radius, { room, reach } = LIFE_SENIOR;
  assert.equal(pushedOffSenior({ x: spot.x + room + radius, z: spot.z }, radius), null);
  for (const [dx, dz] of [[0, 0], [.2, 0], [-.1, .3], [0, -.6]]) {
    const free = pushedOffSenior({ x: spot.x + dx, z: spot.z + dz }, radius), distance = flat(free, spot);
    assert.ok(Math.abs(distance - room - radius) < 1e-9 && distance < reach, `${dx}, ${dz}`);
    if (dx || dz) assert.ok(Math.abs((free.x - spot.x) * dz - (free.z - spot.z) * dx) < 1e-9, 'the way one came');
    assert.equal(pushedOffSenior({ x: free.x + (free.x - spot.x) * 1e-9, z: free.z + (free.z - spot.z) * 1e-9 }, radius), null);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/use-vendored-playcanvas.mjs';
import { PULSE_PERIODS, snapshotForPeriod } from '../npc-factory/dev-runtime-state.mjs';
import { loadNpcPopulation } from '../npc-factory/npc-population-loader.mjs';

// Loaded after the hook above: parts of the anime look import the engine.
const [
  { GATHERING_SOURCE_REGISTRY }, { FISHING_SPOTS }, { LIFT_DATA }, { liftFieldSteps, unpackSteps }, { PLANT_DATA }, { unpackPlants }, { PLANT_SHAPES },
  { addedSolids, keptSolids, raisedWalk }, { finish }, { BUILDINGS }, { OBSTACLES }, { BACK_GATE_SPAWN, MAIN_GATE_SPAWN },
  { LIFE_NODES, LIFE_NODE_BY_ID, LIFE_NODE_KIND, LIFE_NODE_REACH, LIFE_PROJECT_BOARD, LIFE_SOLID_PROPS, LIFE_WORKBENCH, LIFE_YARD, LIFE_YARD_SIGN, pushedOutOfProps },
  { campusNavGraph }, { getPlaceZoneAt }, { PLAYER_ORIGIN_Y, WALK_SHAPE }, { outsideRenderedCorridors }, { ownGroundHeight }, { SEAT_ANCHORS },
  { cameraSafeFraction, canOccupy, moveAroundObstacles }
] = await Promise.all([
  import('../src/activity/gathering-source-registry.js'), import('../src/activity/fishing-spots.js'), import('../src/anime-canal/lift-data.js'), import('../src/anime-canal/lift-field.js'),
  import('../src/anime-canal/plant-data.js'), import('../src/anime-canal/plant-list.js'), import('../src/anime-canal/plant-shapes.js'),
  import('../src/anime-canal/solids.js'), import('../src/anime-canal/steps.js'), import('../src/basic-campus.js'), import('../src/campus-layout.js'), import('../src/campus-spawn.js'),
  import('../src/life-loop/life-loop-places.js'),
  import('../src/navigation/campus-navigation.js'), import('../src/place-zone-registry.js'), import('../src/player-dimensions.js'), import('../src/road-pole-clearance.js'), import('../src/roadview-layout.js'), import('../src/seat-anchors.js'),
  import('../src/world-collision.js')
]);

// Where the life loop stands on the campus, asked of the campus itself: the older look and the anime look
// have different houses, fences and trees, and a place has to be right in both.
const bytes = data => Uint8Array.from(atob(data), letter => letter.charCodeAt(0));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const outline = solid => {
  const xs = solid.polygon?.map(p => p.x) ?? [solid.minX, solid.maxX], zs = solid.polygon?.map(p => p.z) ?? [solid.minZ, solid.maxZ];
  return { solid, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
};
const REACH = 70; // everything the yard, its camera and the way from the gate can touch
const middle = { x: 20, z: -86 };
const nearYard = list => list.map(outline).filter(b => b.maxX > middle.x - REACH && b.minX < middle.x + REACH && b.maxZ > middle.z - REACH && b.minZ < middle.z + REACH);
const looks = { today: nearYard(OBSTACLES), anime: nearYard([...keptSolids(OBSTACLES, { hills: true }), ...addedSolids({ hills: true })]) };
const around = (list, { x, z }, r) => list.filter(b => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r).map(b => b.solid);

const lift = finish((function* () { return yield* liftFieldSteps(yield* unpackSteps(bytes(LIFT_DATA))); })());
const crowns = unpackPlants(bytes(PLANT_DATA)).map(plant => ({ ...plant, r: PLANT_SHAPES[plant.kind].crown.radius * plant.size }));
const root = new URL('../', import.meta.url);
const population = await loadNpcPopulation({
  retryDelays: [],
  fetcher: async url => { const body = readFileSync(new URL(String(url).replace(/^\//, ''), root)); return { ok: true, status: 200, json: async () => JSON.parse(body), arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) }; }
});
const stops = PULSE_PERIODS.flatMap(period => snapshotForPeriod(population.batch, period).actors.map(actor => actor.position).filter(Boolean));

const places = [
  ...LIFE_NODES.map(node => ({ name: node.nodeId, ...node.position, free: .6 })),
  { name: LIFE_WORKBENCH.id, ...LIFE_WORKBENCH.position, free: 1.1 }, { name: LIFE_PROJECT_BOARD.id, ...LIFE_PROJECT_BOARD.position, free: 1.1 },
  { name: LIFE_YARD_SIGN.id, ...LIFE_YARD_SIGN.position, free: .5 }
];

test('the plants are one closed list of gathering sources that takes nothing from the game’s own', () => {
  assert.equal(LIFE_NODES.length, 9);
  assert.equal(LIFE_NODE_BY_ID.size, LIFE_NODES.length);
  assert.equal(LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER).length, 5, 'four fibres make the first cushion, so one plant may still be growing');
  for (const node of LIFE_NODES) {
    assert.ok(Object.isFrozen(node) && Object.isFrozen(node.position), node.nodeId);
    assert.ok(!GATHERING_SOURCE_REGISTRY.has(node.nodeId), `${node.nodeId} is not one of the registered sources`);
    assert.ok(node.holdMs >= 1000 && node.holdMs <= 3000, 'held for 1 to 3 seconds');
    assert.ok(node.regrowMs >= 45_000 && node.regrowMs <= 90_000, 'back after 45 to 90 seconds');
    assert.equal(node.quantity, 1);
    assert.equal(node.reach, LIFE_NODE_REACH);
    assert.equal(node.zoneId, getPlaceZoneAt(node.position)?.id ?? null);
  }
});

test('every place is open flat ground in both looks: no house, fence, road, slope or raised ground', () => {
  const raised = raisedWalk({ hills: true, feet: () => 0 });
  for (const place of places) {
    const at = { x: place.x, z: place.z, y: PLAYER_ORIGIN_Y + ownGroundHeight(place.x, place.z) };
    for (const [look, list] of Object.entries(looks)) assert.ok(canOccupy(at, { ...WALK_SHAPE, radius: place.free }, around(list, place, 4)), `${place.name} is free in the ${look} look`);
    assert.ok(outsideRenderedCorridors(place, .8), `${place.name} is off every road, walk and crossing`);
    assert.equal(raised(place.x, place.z), null, `${place.name} is not on a terrace of the anime look`);
    const ring = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [place.x + x, place.z + z]);
    for (const [what, heights, most] of [['own ground', ring.map(([x, z]) => ownGroundHeight(x, z)), .02], ['drawn ground', ring.map(([x, z]) => lift.heightAt(x, z)), .12]])
      assert.ok(Math.max(...heights) - Math.min(...heights) <= most, `${place.name} stands level on the ${what}`);
    assert.ok(BUILDINGS.every(({ vertices = [] }) => vertices.every(p => flat(p, place) > 3)), `${place.name} keeps away from the buildings`);
  }
});

test('nothing of the campus is taken over: its ways, characters, seats, fishing spots and trees keep their room', () => {
  const graph = campusNavGraph();
  assert.equal(population.expansion, 'READY');
  assert.equal(population.batch.npcs.length, 48);
  assert.ok(stops.length > 150, 'the stops of all campus characters over the whole day');
  for (const place of places) {
    const way = graph.nearestEdgePoint(place, { maxDistance: 60 });
    assert.ok(!way || way.distance >= 1.6, `${place.name} is ${way?.distance.toFixed(2)} from a way people walk`);
    assert.ok(stops.every(stop => flat(stop, place) >= 3), `${place.name} is no stop of a campus character`);
    assert.ok(SEAT_ANCHORS.every(seat => flat(seat.position, place) >= 3), `${place.name} is no seat`);
    assert.ok(FISHING_SPOTS.every(spot => flat(spot.position ?? spot, place) >= 10), `${place.name} is no fishing spot`);
    const near = crowns.map(crown => ({ crown, gap: flat(crown, place) - crown.r })).sort((a, b) => a.gap - b.gap)[0];
    assert.ok(near.gap >= 1, `${place.name} is ${near.gap.toFixed(2)} from the crown of a ${near.crown.kind}`);
  }
});

test('things of the yard keep apart, so that one place offers one thing at a time', () => {
  for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) assert.ok(flat(a, b) >= 2.5, `${a.name} and ${b.name}`);
  for (const node of LIFE_NODES) assert.ok(flat(node.position, LIFE_YARD.center) < LIFE_YARD.radius - 15, 'drawn long before one gets there');
  for (const prop of LIFE_SOLID_PROPS) assert.equal(pushedOutOfProps(LIFE_NODES[0].position, WALK_SHAPE.radius, [prop]), null, 'no plant grows inside a prop');
});

test('the camera behind the player has its full distance on every side of every plant and prop', () => {
  const pitch = .376, distance = 3.5, eye = .8;
  for (const [look, list] of Object.entries(looks)) for (const place of places) {
    const near = around(list, place, 8);
    for (let side = 0; side < 8; side++) {
      const x = place.x + Math.sin(side * Math.PI / 4) * 1.1, z = place.z + Math.cos(side * Math.PI / 4) * 1.1;
      for (let k = 0; k < 16; k++) {
        const yaw = k * Math.PI / 8, back = Math.cos(pitch) * distance;
        const safe = cameraSafeFraction([x, eye, z], [x + Math.sin(yaw) * back, eye + Math.sin(pitch) * distance, z - Math.cos(yaw) * back], near);
        assert.ok(safe > .99, `${place.name}, ${look} look, side ${side}, camera ${k}: ${safe.toFixed(2)}`);
      }
    }
  }
});

/** Walks a straight line with the collision of the game and tells how far from its end it stops. */
function walk(list, from, to, step, props = LIFE_SOLID_PROPS) {
  let at = { x: from.x, y: PLAYER_ORIGIN_Y, z: from.z };
  for (let gone = 0; gone < 300; gone += step) {
    const left = flat(at, to);
    if (left < .9) return left;
    const s = Math.min(step, left), next = moveAroundObstacles(at, (to.x - at.x) / left * s, (to.z - at.z) / left * s, around(list, at, 6));
    const free = pushedOutOfProps(next, WALK_SHAPE.radius, props) ?? next;
    at = { ...at, x: free.x, z: free.z };
  }
  return flat(at, to);
}
test('one walks from the main gate straight to everything there, at any frame rate, and between the plants nothing of the campus is in the way', () => {
  const front = prop => ({ x: prop.position.x, z: prop.position.z - prop.depth / 2 - .8 }), goals = [...LIFE_NODES.map(node => node.position), front(LIFE_WORKBENCH), front(LIFE_PROJECT_BOARD)];
  for (const [look, list] of Object.entries(looks)) {
    // 7 units a second at 60, 20 and 10 pictures a second, and running at the slowest.
    for (const goal of goals) for (const step of [.12, .35, .7, 1.2]) assert.ok(walk(list, MAIN_GATE_SPAWN, goal, step) < .9, `${look} look: from the gate to ${goal.x}, ${goal.z} in steps of ${step}`);
    // Between two plants only the yard's own bench and board may stand, and those one walks around.
    for (const from of LIFE_NODES) for (const to of LIFE_NODES) if (from !== to) {
      const left = walk(list, from.position, to.position, .35, []);
      assert.ok(left < .9, `${look} look: from ${from.nodeId} to ${to.nodeId}, ${left.toFixed(1)} left`);
    }
  }
  assert.ok(flat(BACK_GATE_SPAWN, LIFE_YARD.center) > LIFE_YARD.radius, 'at the back gate nothing of the yard is drawn');
});

test('the workbench, the board and the sign are solid, and nobody is left inside them', () => {
  const radius = WALK_SHAPE.radius;
  for (const prop of LIFE_SOLID_PROPS) {
    const { x, z } = prop.position, { box } = prop;
    assert.equal(box.maxX - box.minX > 0 && box.maxZ - box.minZ > 0, true);
    for (const [dx, dz] of [[0, 0], [.1, .05], [-.2, 0], [0, -.05]]) {
      const out = pushedOutOfProps({ x: x + dx, z: z + dz }, radius);
      assert.ok(out, prop.id);
      assert.equal(pushedOutOfProps(out, radius), null, 'and once out it stays out');
      assert.ok(flat(out, prop.position) < 2, 'to the nearest edge, not across the lawn');
    }
    assert.equal(pushedOutOfProps({ x, z: box.minZ - radius - .01 }, radius), null, 'one can stand right before it');
  }
  // Used from the front, within reach, without standing in the reach of a plant.
  for (const prop of [LIFE_WORKBENCH, LIFE_PROJECT_BOARD]) {
    const before = { x: prop.position.x, z: prop.box.minZ - radius - .2 };
    assert.ok(flat(before, prop.position) < prop.reach, prop.id);
    assert.ok(LIFE_NODES.every(node => flat(node.position, before) > node.reach), `${prop.id} is used without a plant in reach`);
  }
});

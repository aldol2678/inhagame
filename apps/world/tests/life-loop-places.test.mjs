import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/use-vendored-playcanvas.mjs';
import { PULSE_PERIODS, snapshotForPeriod } from '../npc-factory/dev-runtime-state.mjs';
import { loadNpcPopulation } from '../npc-factory/npc-population-loader.mjs';

// Loaded after the hook above: parts of the anime look import the engine.
const [
  { GATHERING_SOURCE_REGISTRY }, { FISHING_SPOTS }, { LIFT_DATA }, { liftFieldSteps, unpackSteps }, { PLANT_DATA }, { unpackPlants }, { PLANT_SHAPES },
  { addedSolids, keptSolids, raisedWalk }, { finish }, { BUILDINGS }, { FACILITIES }, { OBSTACLES }, { BACK_GATE_SPAWN, MAIN_GATE_SPAWN }, { DORM_1_CAMPUS_RETURN, DORM_1_ENTRANCE },
  { ARROW_STEP }, { wayLength, wayPast },
  { LIFE_BUYER, LIFE_NODES, LIFE_NODE_BY_ID, LIFE_NODE_KIND, LIFE_NODE_REACH, LIFE_PROJECT_BOARD, LIFE_SOLID_PROPS, LIFE_STALL, LIFE_WORKBENCH, LIFE_YARD, LIFE_YARD_SIGN, pushedOutOfProps },
  { campusNavGraph }, { getPlaceZoneAt }, { PLAYER_ORIGIN_Y, WALK_SHAPE }, { outsideRenderedCorridors }, { ownGroundHeight }, { SEAT_ANCHORS },
  { LIFE_STEP }, { placeOfStep, wayTo }, { cameraSafeFraction, canOccupy, moveAroundObstacles }
] = await Promise.all([
  import('../src/activity/gathering-source-registry.js'), import('../src/activity/fishing-spots.js'), import('../src/anime-canal/lift-data.js'), import('../src/anime-canal/lift-field.js'),
  import('../src/anime-canal/plant-data.js'), import('../src/anime-canal/plant-list.js'), import('../src/anime-canal/plant-shapes.js'),
  import('../src/anime-canal/solids.js'), import('../src/anime-canal/steps.js'), import('../src/basic-campus.js'), import('../src/campus-facilities.js'), import('../src/campus-layout.js'), import('../src/campus-spawn.js'), import('../src/dorm1-layout.js'),
  import('../src/life-loop/life-loop-chip.js'), import('../src/life-loop/life-loop-detour.js'),
  import('../src/life-loop/life-loop-places.js'),
  import('../src/navigation/campus-navigation.js'), import('../src/place-zone-registry.js'), import('../src/player-dimensions.js'), import('../src/road-pole-clearance.js'), import('../src/roadview-layout.js'), import('../src/seat-anchors.js'),
  import('../src/life-loop/life-loop-progress.js'), import('../src/life-loop/life-loop-way.js'), import('../src/world-collision.js')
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
  { name: LIFE_YARD_SIGN.id, ...LIFE_YARD_SIGN.position, free: .5 }, { name: LIFE_STALL.id, ...LIFE_STALL.position, free: 1.1 }
], people = [{ name: LIFE_BUYER.id, ...LIFE_BUYER.position, free: .6 }];

test('the yard nodes are one closed list of gathering sources that takes nothing from the game’s own', () => {
  const plants = LIFE_NODES.filter(node => [LIFE_NODE_KIND.FIBER, LIFE_NODE_KIND.LEAF].includes(node.kind));
  assert.equal(plants.length, 9);
  assert.deepEqual(plants.map(node => node.nodeId), ['fiber_tuft_01', 'fiber_tuft_02', 'fiber_tuft_03', 'fiber_tuft_04', 'fiber_tuft_05',
    'leaf_pile_01', 'leaf_pile_02', 'leaf_pile_03', 'leaf_pile_04'].map(id => 'gathering.practice_yard.' + id));
  assert.equal(LIFE_NODES.length, 11);
  for (const [kind, itemId] of [[LIFE_NODE_KIND.LOG, 'material.timber'], [LIFE_NODE_KIND.ORE, 'material.iron_hardware']]) {
    const nodes = LIFE_NODES.filter(node => node.kind === kind);
    assert.equal(nodes.length, 1);
    const node = nodes[0];
    assert.deepEqual([node.zoneId, node.itemId, node.holdMs, node.regrowMs], ['AREA_CENTRAL_LAWN', itemId, 1800, 60_000]);
  }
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
  for (const place of [...places, ...people]) {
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
  for (const place of [...places, ...people]) {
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
const front = prop => ({ x: prop.position.x, z: prop.position.z - prop.depth / 2 - .8 });
test('one walks from the main gate straight to everything there, at any frame rate, and between the plants nothing of the campus is in the way', () => {
  const goals = [...LIFE_NODES.map(node => node.position), front(LIFE_WORKBENCH), front(LIFE_PROJECT_BOARD), front(LIFE_STALL)];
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

/** Goes only where the arrow of the chip points, as roughly as it is drawn, and at the end to the thing itself. Tells whether that gets within reach. */
function followArrow(list, from, stepId, reach, step, only = null) {
  const store = { held: () => 0, nodeReady: id => !only || id === only, nodeReadyAt: () => 0 }, round = ARROW_STEP * Math.PI / 180;
  let at = { x: from.x, y: PLAYER_ORIGIN_Y, z: from.z };
  for (let gone = 0; gone < 90; gone += step) {
    const place = placeOfStep(stepId, { store, position: at, space: 'campus' }), left = flat(at, place.position), way = wayTo(place, at, 0);
    if (left <= reach) return { there: true, gone, at };
    const turn = way ? Math.round(way.turn * Math.PI / 180 / round) * round : Math.atan2(place.position.x - at.x, place.position.z - at.z), s = Math.min(step, left);
    const next = moveAroundObstacles(at, Math.sin(turn) * s, Math.cos(turn) * s, around(list, at, 6)), free = pushedOutOfProps(next, WALK_SHAPE.radius) ?? next;
    at = { ...at, x: free.x, z: free.z };
  }
  return { there: false, at };
}
const STEPS = [.12, .35, .7, 1.2], [house] = FACILITIES.find(({ id }) => id === 'bldg_continuing').rings;
test('whoever only follows the arrow gets from the yard to the dormitory and back, past the house in between', () => {
  const door = [LIFE_STEP.PLACE, 1.7], out = DORM_1_CAMPUS_RETURN.position, legs = [
    ...[front(LIFE_WORKBENCH), front(LIFE_PROJECT_BOARD), ...LIFE_NODES.filter(node => [LIFE_NODE_KIND.FIBER, LIFE_NODE_KIND.LEAF].includes(node.kind)).map(node => node.position)].map(from => [from, ...door]),
    [out, LIFE_STEP.WEAVE, LIFE_WORKBENCH.reach], [out, LIFE_STEP.BUILD, LIFE_PROJECT_BOARD.reach],
    ...LIFE_NODES.filter(node => node.kind === LIFE_NODE_KIND.FIBER).map(node => [out, LIFE_STEP.GATHER, node.reach, node.nodeId])
  ];
  assert.equal(legs.length, 18);
  const [log, ore] = LIFE_NODES.filter(node => [LIFE_NODE_KIND.LOG, LIFE_NODE_KIND.ORE].includes(node.kind));
  for (const [a, b] of [[log, ore], [ore, log]]) legs.push(
    [a.position, ...door], [out, LIFE_STEP.SUPPLIES, a.reach, a.nodeId],
    [a.position, LIFE_STEP.SUPPLIES, b.reach, b.nodeId], [a.position, LIFE_STEP.CRAFT, LIFE_WORKBENCH.reach]);
  assert.equal(legs.length, 26);
  // What is sold was made at the bench, or comes back from the room; from the stall on to the next wood and iron.
  for (const from of [front(LIFE_WORKBENCH), front(LIFE_PROJECT_BOARD), out, log.position, ore.position]) legs.push([from, LIFE_STEP.SELL, LIFE_STALL.reach]);
  for (const node of [log, ore]) legs.push([front(LIFE_STALL), LIFE_STEP.SUPPLIES, node.reach, node.nodeId]);
  legs.push([front(LIFE_STALL), LIFE_STEP.CRAFT, LIFE_WORKBENCH.reach], [front(LIFE_STALL), ...door]);
  for (const [look, list] of Object.entries(looks)) {
    for (const [from, stepId, reach, only] of legs) for (const step of STEPS) {
      const { there, gone, at } = followArrow(list, from, stepId, reach, step, only), what = `${look} look, ${stepId} from ${from.x}, ${from.z} in steps of ${step}`;
      assert.ok(there, `${what}: ends at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
      assert.ok(gone < 70, `${what}: ${gone.toFixed(0)} long`);
    }
    // That is what the corners are for: straight on, both ways of the round end at the wall of the house.
    for (const [from, to] of [[front(LIFE_WORKBENCH), DORM_1_ENTRANCE.position], [out, front(LIFE_PROJECT_BOARD)]]) assert.ok(walk(list, from, to, .35) > 20, `${look} look: straight on from ${from.x}, ${from.z}`);
  }
});

test('the way past the house never leads through it, and is the straight line wherever that is free', () => {
  const inside = (p, ring) => ring.reduce((odd, a, i) => { const b = ring[(i + 1) % ring.length]; return a.z > p.z !== b.z > p.z && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x ? !odd : odd; }, false);
  /** The least distance from the house on the line between two points, looked up every tenth of a step; 0 inside. */
  const clearance = (a, b) => {
    let least = Infinity;
    for (let k = 0, n = Math.max(1, Math.ceil(flat(a, b) * 10)); k <= n; k++) {
      const p = { x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n };
      if (inside(p, house)) return 0;
      house.forEach((c, i) => { const d = house[(i + 1) % house.length], t = Math.max(0, Math.min(1, ((p.x - c.x) * (d.x - c.x) + (p.z - c.z) * (d.z - c.z)) / flat(c, d) ** 2)); least = Math.min(least, Math.hypot(p.x - c.x - (d.x - c.x) * t, p.z - c.z - (d.z - c.z) * t)); });
    }
    return least;
  };
  let bent = 0, straight = 0;
  for (const goal of [DORM_1_ENTRANCE.position, LIFE_PROJECT_BOARD.position]) for (let x = 0; x <= 72; x += 4) for (let z = -138; z <= -66; z += 4) {
    const from = { x, z }, own = clearance(from, from), way = wayPast(from, goal), what = `from ${x}, ${z} to ${goal.x}, ${goal.z}`;
    if (own < .3) continue; // in the house, or nearer to it than anybody can stand
    assert.equal(way.at(-1), goal, what);
    // Between the wings of the house one has to walk out of the bay first; there it only has to lead somewhere.
    if (x > 38 && x < 56 && z > -112 && z < -104) continue;
    let at = from;
    for (const point of way) { assert.ok(clearance(at, point) >= Math.min(own, 1.1), `${what}: ${clearance(at, point).toFixed(2)} from the wall on the way to ${point.x.toFixed(1)}, ${point.z.toFixed(1)}`); at = point; }
    if (way.length > 1) { bent++; assert.ok(clearance(from, goal) < 1.8, `${what}: no corner without need`); assert.ok(wayLength(from, way) < flat(from, goal) * 1.5, what); } else straight++;
  }
  assert.ok(bent > 60 && straight > 300, `${bent} ways past a corner, ${straight} straight ones`);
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
  for (const prop of [LIFE_WORKBENCH, LIFE_PROJECT_BOARD, LIFE_STALL]) {
    const before = { x: prop.position.x, z: prop.box.minZ - radius - .2 };
    assert.ok(flat(before, prop.position) < prop.reach, prop.id);
    assert.ok(LIFE_NODES.every(node => flat(node.position, before) > node.reach), `${prop.id} is used without a plant in reach`);
  }
});

test('the label no longer stops guidance outside F range, even with another resource nearby', () => {
  const store = { held: () => 0, nodeReady: () => true };
  for (const [stepId, space] of [[LIFE_STEP.GATHER, 'campus'], [LIFE_STEP.SUPPLIES, 'campus'], [LIFE_STEP.WEAVE, 'campus'],
    [LIFE_STEP.PLACE, 'campus'], [LIFE_STEP.PLACE, 'ROOM_DORM1_LOBBY'], [LIFE_STEP.SUPPLIES, 'ROOM_DORM1_LOBBY'],
    [LIFE_STEP.SUPPLIES, 'ROOM_PERSONAL_BASIC']]) {
    const place = placeOfStep(stepId, { store, space, position: LIFE_NODES[0].position });
    const arrowAt = distance => wayTo(place, { ...place.position, x: place.position.x + distance }, 0);
    assert.ok(arrowAt(place.reach + .01));
    assert.equal(arrowAt(place.reach - .01), null);
  }
});

test('the workbench arrow stays up while a ready tuft takes the F action at the edge of both ranges', () => {
  const position = { x: 35.82, z: -77.24 }, tuft = LIFE_NODE_BY_ID.get('gathering.practice_yard.fiber_tuft_03');
  assert.ok(flat(position, LIFE_WORKBENCH.position) <= LIFE_WORKBENCH.reach);
  assert.ok(flat(position, tuft.position) <= tuft.reach);
  for (const step of [LIFE_STEP.WEAVE, LIFE_STEP.CRAFT]) {
    const arrow = ready => {
      const store = { nodeReady: id => id !== tuft.nodeId || ready };
      return wayTo(placeOfStep(step, { store, position, space: 'campus' }), position, 0);
    };
    assert.equal(arrow(true)?.name, '작업대');
    assert.equal(arrow(false), null, 'a regrowing tuft yields the action to the bench');
  }
});

test('the arrows lead through the lobby to the desk only for an unlocked frame goal', () => {
  const store = { state: { milestones: {}, goal: 'FRAME' } }, space = 'ROOM_PERSONAL_BASIC';
  const place = stepId => placeOfStep(stepId, { store, space });
  assert.equal(place(LIFE_STEP.PLACE), null);
  store.state.milestones.firstPlacedAt = 1;
  for (const stepId of [LIFE_STEP.PLACE, LIFE_STEP.DISPLAY]) {
    const desk = place(stepId);
    assert.deepEqual(desk.position, { x: 2.05, z: .5 });
    assert.ok(wayTo(desk, { x: 2, z: .2 }, 0), 'a few centimetres short of the desk placement range');
    assert.equal(wayTo(desk, { x: 2, z: .4 }, 0), null);
    assert.equal(placeOfStep(stepId, { store, space: 'ROOM_DORM1_LOBBY' }).name, '내 방 문');
  }
  store.state.goal = 'CUSHION';
  assert.equal(place(LIFE_STEP.PLACE), null);
});

test('from either side of the yard, take the arrow around the board or bench to each frame material', () => {
  for (const [look, list] of Object.entries(looks)) {
    for (const target of LIFE_NODES.filter(node => [LIFE_NODE_KIND.LOG, LIFE_NODE_KIND.ORE].includes(node.kind))) {
      for (const { position, nodeId } of LIFE_NODES) for (const step of STEPS) {
        const result = followArrow(list, position, LIFE_STEP.SUPPLIES, target.reach, step, target.nodeId);
        assert.ok(result.there, `${look}: ${nodeId} to ${target.nodeId} at ${step}`);
      }
    }
  }
});

test('supply routing uses the missing ingredient and the nearest available node or earliest regeneration', () => {
  const [log, ore] = LIFE_NODES.filter(node => [LIFE_NODE_KIND.LOG, LIFE_NODE_KIND.ORE].includes(node.kind));
  const stock = {}, readyAt = {};
  const store = { held: id => stock[id] ?? 0, nodeReadyAt: id => readyAt[id] ?? 0, nodeReady: id => !readyAt[id] };
  const target = position => placeOfStep(LIFE_STEP.SUPPLIES, { store, position, space: 'campus' })?.nodeId;
  assert.equal(target(DORM_1_CAMPUS_RETURN.position), log.nodeId);
  assert.equal(target(ore.position), ore.nodeId);
  readyAt[ore.nodeId] = 20;
  assert.equal(target(ore.position), log.nodeId);
  readyAt[log.nodeId] = 25;
  assert.equal(target(log.position), ore.nodeId);
  stock[ore.itemId] = 1;
  assert.equal(target(ore.position), log.nodeId);
  stock[log.itemId] = 1;
  assert.equal(target(ore.position), undefined, 'both supplies, no more gathering');
  stock[ore.itemId] = 0;
  assert.equal(target(log.position), ore.nodeId);
});

test('the buyer stands behind the counter: one talks across it, and nobody walks through either', () => {
  const radius = WALK_SHAPE.radius, { position, reach, release } = LIFE_BUYER, { box } = LIFE_STALL, before = { x: LIFE_STALL.position.x, z: box.minZ - radius - .01 };
  assert.ok(position.z > LIFE_STALL.position.z + LIFE_STALL.depth / 2 && flat(position, LIFE_STALL.position) < 1, 'right behind it');
  assert.ok(position.x - .3 > box.minX && position.x + .3 < box.maxX && position.z + .3 < box.maxZ, 'and no gap between the two to be caught in');
  assert.ok(flat(before, LIFE_STALL.position) < reach && flat(before, position) < release, 'in reach from the front, and the talk goes on there');
  assert.ok(reach + flat(position, LIFE_STALL.position) < release, 'wherever it begins it does not end at once');
});

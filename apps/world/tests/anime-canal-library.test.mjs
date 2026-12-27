import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { JEONGSEOK_CAMPUS_RETURN, JEONGSEOK_ENTRANCE } from '../src/jeongseok/interior-rooms.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// The terrace before 정석, the gardens beside it and the stairs of 로스쿨관: where people walk on other ground than today while the look is shown.
await nullApp();
const [front, { addedSolids, createSolids, keptSolids }, { loadLiftField }, { drawHouse }, { LIFT_HOUSES }, { guideSteps }, { finish }, law, { isMoved, placed }, { LAW_ROAD }, { measured }, garden, { isOldAircraft }, { isOldStudent }, { isOldTower }, { isOldGate }, { isOldPavilion }, { isLowered }, { isOldStand }, { isOldWest }, { isOldNorthGate }, { DOOR_MOVE, HOUSE_MOVE }] = await Promise.all([
  'library-front', 'solids', 'lift', 'building-plans', 'lift-data', 'guide', 'steps', 'law-front', 'placed-houses', 'campus-ways', 'library-garden', 'fountain-garden', 'aircraft', 'student-front', 'tower-square', 'gate-front', 'pond-pavilion', 'house-annexes', 'north-stand', 'stadium-west', 'north-gate', 'library-frame'
].map(name => import(`../src/anime-canal/${name}.js`)));
const { AT_DOOR, FLIGHT, FLIGHTS, FRONT_DOOR, FRONT_WAYS, PODIUM_END, TERRACE, WAY, frontAt, frontGround, frontOf, frontWalk, isOldFront, raisedLevel } = front;
const { lawAt, lawWalk, RAMP: LAW_RAMP, STAIRS, STAIRS_FOOT } = law;
const field = loadLiftField(), foot = WALK_SHAPE.footOffset, solids = createSolids({ getPlayerPosition: () => ({ x: 0, z: -118 }) });
/** How high somebody stands above the lawns of the canal, in the picture. */
const drawn = (x, z) => roadviewGroundHeight(x, z) + field.heightAt(x, z);
const shown = run => { solids.setActive(true); try { return run(); } finally { solids.setActive(false); } };
/** Walks to a place in small steps, on the ground, and tells where one arrives and the highest step on the way. */
function walk(from, to, step = .12) {
  const many = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step), dx = (to.x - from.x) / many, dz = (to.z - from.z) / many;
  let at = { ...from, y: roadviewGroundHeight(from.x, from.z) + foot }, steepest = 0;
  for (let k = 0; k < many; k++) {
    const next = moveAroundObstacles(at, dx, dz);
    steepest = Math.max(steepest, Math.abs(drawn(next.x, next.z) - drawn(at.x, at.z)));
    at = { ...next, y: roadviewGroundHeight(next.x, next.z) + foot };
  }
  return { ...at, steepest };
}

test('without the look nothing of the terrace is there', () => {
  const places = []; for (let u = -31; u < 84; u += 1.7) for (let v = -31; v < 11; v += .9) places.push(frontAt(u, v));
  for (let u = -8; u < 6; u += .5) for (let out = -1; out < 4; out += .5) places.push(lawAt(u, out));
  const today = places.map(({ x, z }) => roadviewGroundHeight(x, z));
  const above = shown(() => places.map(({ x, z }) => roadviewGroundHeight(x, z)));
  assert.ok(above.some((y, i) => Math.abs(y - today[i]) > 1));
  assert.deepEqual(places.map(({ x, z }) => roadviewGroundHeight(x, z)), today);
  setRaisedGround(() => 3); assert.equal(roadviewGroundHeight(0, 0), 3); setRaisedGround(); assert.notEqual(roadviewGroundHeight(0, 0), 3);
  // Only today's own guards and beds before the house make room for it, the house itself, 로스쿨관 and 우남호, which move, the walls of 5호관, whose court is wider, the upper floors and the front of 학생회관, the pillars and benches of 비룡탑, the booth, the two walls and the guestbook at the main gate, the round pavilion in 인경호, the walls of the stadium where it is open now, and the old back gate with its booth, its two signals and the three rails of the street across its new opening.
  const gone = OBSTACLES.filter(isOldFront), moved = OBSTACLES.filter(isMoved), flown = OBSTACLES.filter(isOldAircraft), upper = OBSTACLES.filter(solid => isOldStudent(solid, { hills: false })), facade = OBSTACLES.filter(solid => isOldStudent(solid) && !upper.includes(solid)), north = OBSTACLES.filter(isOldNorthGate), tower = OBSTACLES.filter(isOldTower), gate = OBSTACLES.filter(isOldGate), pavilion = OBSTACLES.filter(isOldPavilion), lowered = OBSTACLES.filter(isLowered), open = OBSTACLES.filter(solid => isOldStand(solid) || isOldWest(solid));
  assert.ok(gone.length > 20 && gone.every(({ id }) => id.startsWith('library_') || id === 'bldg_jungseok') && moved.length > 0 && moved.every(({ id }) => /^bldg_(lawschool|05)_/.test(id)) && keptSolids(OBSTACLES).some(({ id }) => id === 'bldg_05_clock_core'));
  // 정석 stands as far to the north-east as the photographs show it, with its roofs and the steps of its rear door, as tall and as wide as ever; on flat ground it stays.
  const house = gone.filter(({ id }) => /^bldg_jungseok$|^library_(entry_canopy|overhanging_roof|upper_pavilion|rear_side_)/.test(id)), there = addedSolids();
  assert.ok(house.length > 4 && house.some(({ id }) => id === 'bldg_jungseok') && Math.abs(Math.hypot(...HOUSE_MOVE) * 2 - 9.6) < .1 && Math.abs(Math.hypot(...DOOR_MOVE) * 2 - 8) < .1, `${house.map(({ id }) => id)}`);
  for (const solid of house) {
    const [dx, dz] = solid.id === 'library_entry_canopy' ? DOOR_MOVE : HOUSE_MOVE, { polygon, minY, maxY } = there.find(({ id }) => id === `${solid.id}_placed`);
    assert.ok(minY === solid.minY && maxY === solid.maxY && polygon.length === solid.polygon.length && polygon.every(({ x, z }, i) => Math.hypot(x - solid.polygon[i].x - dx, z - solid.polygon[i].z - dz) < 1e-9), solid.id);
    assert.ok(keptSolids(OBSTACLES, { hills: false }).includes(solid) && !addedSolids({ hills: false }).some(({ id }) => id === `${solid.id}_placed`), solid.id);
  }
  assert.ok(flown.length > 3 && flown.every(({ id }) => id.startsWith('aircraft_')));
  assert.equal(keptSolids(OBSTACLES).length, OBSTACLES.length - gone.length - moved.length - flown.length - upper.length - facade.length - north.length - tower.length - gate.length - pavilion.length - lowered.length - open.length);
  assert.ok(open.length === 19 && open.every(({ id }) => /^sports_(retaining|side_steps_1)_/.test(id)));
  assert.deepEqual(north.map(({ id }) => id).sort(), ['back_gate_booth', 'back_gate_lintel', 'back_gate_pillar_0', 'back_gate_pillar_1', 'back_gate_pillar_2', 'back_signal_main_-1', 'back_signal_main_1', 'back_street_rail_10', 'back_street_rail_8', 'back_street_rail_9']);
  // C호관 is far lower than its obstacle: a body as high as its railing takes the place of the old one.
  assert.deepEqual(lowered.map(({ id }) => id), ['bldg_c_0']); assert.ok(addedSolids().some(({ id, maxY }) => id === 'annex_bldg_c_0' && maxY < 1.5 && lowered[0].maxY > 9));
  assert.ok(pavilion.length > 5 && pavilion.every(({ id }) => id.startsWith('gazebo_')) && pavilion.length === OBSTACLES.filter(({ id }) => id?.startsWith('gazebo')).length);
  assert.deepEqual(gate.map(({ id }) => id).sort(), ['gate_security_booth', 'gate_wall_-1', 'gate_wall_1', 'main_gate_guestbook_stand']);
  // The 18 stones of 울림돌 stay where they are; on flat ground the old tower does too.
  assert.deepEqual(tower.map(({ id }) => id.replace(/_\d$/, '')).sort(), ['biryong_bench', 'biryong_bench', 'biryong_lower_pillar', 'biryong_lower_pillar', 'biryong_lower_pillar', 'biryong_lower_pillar', 'biryong_main_pillar']);
  assert.equal(keptSolids(OBSTACLES).filter(({ id }) => id.startsWith('echo_stone_')).length, 18); assert.ok(tower.every(solid => keptSolids(OBSTACLES, { hills: false }).includes(solid)));
  // Every wall, stair, rail and counter of the two floors that people walk through still stands there.
  assert.ok(upper.length > 60 && upper.every(({ id }) => id.startsWith('student:')) && !upper.some(({ id }) => /interior|Stair|ExtStep|PlazaCurve|TERRACE|Rail_2F|Lobby|Core(A|BMass)|PublicWing/.test(id)));
  // With the hills its front goes too: the terrace on its pillars with the rails, steps and cheeks before it, and the slabs above the rooms. On flat ground all of that stays.
  // So do the floor plates that are only a few centimetres thick: the ground at the back doors lies as high as they do, and their edge would stop everybody who comes in from there.
  const plates = facade.filter(({ maxY }) => maxY < .05); assert.ok(plates.length === 11 && plates.every(({ id, minY }) => minY >= 0 && /^student:/.test(id)));
  assert.ok(facade.length === 93 && facade.every(({ id, maxY }) => maxY < .05 || /^student:(exterior:\d+:(SC1_RoundedCulture|SC2_TERRACE|HorizontalBand|Pilotis|Rail_2F|TerraceRail|ExtStep|StairCheek|SC1Entry)|interior1:\d+:SC1FloorCulture:|EntryApron:|PlazaCurveTread\d+:)/.test(id)));
  assert.ok(facade.every(solid => keptSolids(OBSTACLES, { hills: false }).includes(solid)) && !upper.some(solid => keptSolids(OBSTACLES, { hills: false }).includes(solid)));
});

test('the hills under the terrace are stored as they were planned, and people stand on what is drawn', () => {
  let looked = 0;
  const wall = front.podiumEdge(-1.35) + front.PODIUM;           // of the house, above the roof of its basement
  for (let u = WAY.foot + .5; u < TERRACE.north; u += .45) for (let v = (u < wall ? PODIUM_END : -5) + .02; v < 8.5; v += .35) {
    const { x, z } = frontAt(u, v), level = raisedLevel(u, v);
    if (level === null || (u > wall - .35 && u < wall && v < -1.3)) continue;      // nobody stands in the plaster of the house
    looked++;
    // Beside the wall of the house the ground carries its floor too.
    const near = u < wall && u > wall - 1.5 && v < -1.3 ? .025 : .006;
    assert.ok(Math.abs(field.heightAt(x, z) - frontGround(x, z)) < near, `the ground at ${u.toFixed(1)}, ${v.toFixed(1)}`);
    assert.ok(frontWalk(x, z) > -1e-9 && Math.abs(frontWalk(x, z) + field.heightAt(x, z) - level) < near, `${frontWalk(x, z)} at ${u.toFixed(1)}, ${v.toFixed(1)}`);
  }
  assert.ok(looked > 2700, `${looked}`);
  // The steps that are drawn are the steps one climbs.
  const { position, index } = drawHouse('bldg_jungseok_front').finish(), treads = new Set();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [...position.subarray(index[t + k] * 3, index[t + k] * 3 + 3)]), y = (a[1] + b[1] + c[1]) / 3;
    // They lean a little, because the road they come from rises.
    const p = b.map((n, k) => n - a[k]), q = c.map((n, k) => n - a[k]), up = p[2] * q[0] - p[0] * q[2];
    if (up < .95 * Math.hypot(p[1] * q[2] - p[2] * q[1], up, p[0] * q[1] - p[1] * q[0])) continue;
    const [u, v] = frontOf((a[0] + b[0] + c[0]) / 3, -(a[2] + b[2] + c[2]) / 3);
    if (v < FLIGHT.from + .02 || v > FLIGHT.to - .02 || !FLIGHTS.some(flight => { const [p, q] = front.flightSides(flight, v); return u > p + .1 && u < q - .1; })) continue;
    if (y > TERRACE.floor - .02) continue;           // the caps of the cheeks
    treads.add(front.TREADS.findIndex(([, end]) => v < end));
    assert.ok(Math.abs(raisedLevel(u, v) - y) < .03, `a tread at ${u.toFixed(1)}, ${v.toFixed(2)} lies at ${y.toFixed(2)}, one stands at ${raisedLevel(u, v).toFixed(2)}`);
  }
  assert.ok(treads.size >= FLIGHT.steps - 2, `${treads.size} treads`);
});

test('one walks up both flights, along the promenade and down the stepped way, to the doors', () => shown(() => {
  for (const way of FRONT_WAYS) for (const chain of [way, way.toReversed()]) for (let i = 1; i < chain.length; i++) {
    const from = frontAt(...chain[i - 1]), to = frontAt(...chain[i]), end = walk(from, to);
    assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < .02, `${chain[i - 1]} to ${chain[i]} ends at ${frontOf(end.x, end.z).map(n => n.toFixed(1))}`);
    assert.ok(end.steepest < .16, `a step of ${end.steepest.toFixed(2)} on the way from ${chain[i - 1]} to ${chain[i]}`);
  }
  // The door opens where the house stands, and whoever comes out stands on the floor.
  const door = frontAt(...FRONT_DOOR), { position, radius } = JEONGSEOK_ENTRANCE, { x, y, z } = JEONGSEOK_CAMPUS_RETURN.position;
  const inside = walk(door, position), way = Math.hypot(inside.x - position.x, inside.z - position.z);
  assert.ok(way < radius, `${way} from the door`);
  assert.ok(Math.abs(y - foot - roadviewGroundHeight(x, z)) < .01 && canOccupy({ x, y, z }));
  assert.ok(Math.abs(TERRACE.floor - LIFT_HOUSES.bldg_jungseok - roadviewGroundHeight(door.x, door.z)) < .05);
}));

test('the doors of 정석 stand where the house does, and where they always were without the look', () => {
  const places = () => [JEONGSEOK_ENTRANCE, JEONGSEOK_CAMPUS_RETURN].map(({ position }) => ({ ...position })), today = places(), flat = createSolids({ hills: false, getPlayerPosition: () => ({ x: 0, z: -118 }) });
  const moved = shown(places);
  moved.forEach(({ x, y, z }, i) => assert.ok(Math.hypot(x - today[i].x - DOOR_MOVE[0], z - today[i].z - DOOR_MOVE[1]) < 1e-9 && y === today[i].y));
  assert.deepEqual(places(), today);
  // On flat ground the house keeps its place, and so do its doors.
  flat.setActive(true); try { assert.deepEqual(places(), today); } finally { flat.setActive(false); }
  // They lie as far before the wall as they always did, on the axis of the canopy.
  const [u, v] = frontOf(moved[0].x, moved[0].z); assert.ok(Math.abs(u - front.LOOKOUT.middle) < .05 && v < FRONT_DOOR[1] && v > FRONT_DOOR[1] - .2, `${u}, ${v}`);
});

test('nobody falls off the terrace or climbs it where there are no stairs', () => shown(() => {
  const step = .25;
  let moves = 0;
  const stroll = (place, [u0, u1], [v0, v1], far) => { for (let u = u0; u <= u1; u += .5) for (let v = v0; v <= v1; v += far) {
    const p = place(u, v), at = { ...p, y: roadviewGroundHeight(p.x, p.z) + foot };
    if (!canOccupy(at)) continue;
    for (const [du, dv] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const to = place(u + du, v + dv), end = moveAroundObstacles(at, to.x - p.x, to.z - p.z);
      if (Math.hypot(end.x - p.x, end.z - p.z) < step * .9) continue;
      moves++;
      assert.ok(Math.abs(drawn(end.x, end.z) - drawn(p.x, p.z)) < .32, `from ${u}, ${v} by ${du}, ${dv}: ${(drawn(end.x, end.z) - drawn(p.x, p.z)).toFixed(2)}`);
    }
  } };
  stroll(frontAt, [-26, 82], [-6, 9], step);
  assert.ok(moves > 30_000, `${moves}`);
  stroll(frontAt, [-31, 2], [-31, -6], .5); stroll(frontAt, [36, 60], [-20, -6], .5);
  stroll(frontAt, [43, 79], [-30, -.5], .5);
  stroll(lawAt, [-10, 10], [-1, 6], step);
  assert.ok(moves > 50_000, `${moves}`);
}));

test('the garden, the roof of the basement and the road before 로스쿨관 are open to walk', () => shown(() => {
  // Along the path of slabs from the basement and around the square court; and over the roof above it, from the promenade.
  const slabs = measured([[-2.2, -20.1], [-8.7, -20.4], [-10.2, -18.6], [-11.3, -17.3], [-12, -14.8], [-14.3, -14.4], [-14.8, -12.4]]).map(([u, v]) => frontAt(u, v)), roof = [[6, 1.55], [2.65, 1.55], [2.25, -6], [2.25, PODIUM_END + .7]].map(([u, v]) => frontAt(u, v));
  for (const chain of [slabs, roof]) for (let i = 1; i < chain.length; i++) {
    const end = walk(chain[i - 1], chain[i]);
    assert.ok(Math.hypot(end.x - chain[i].x, end.z - chain[i].z) < .02 && end.steepest < .1, `${chain === roof ? 'roof' : 'slabs'} ${i}: ends at ${frontOf(end.x, end.z).map(n => n.toFixed(1))}, ${end.steepest.toFixed(2)}`);
  }
  // The house stands beyond the road; one walks along both lanes, through where its hall is in the flat game.
  const [p, q] = LAW_ROAD, long = Math.hypot(q[0] - p[0], q[1] - p[1]), lane = (s, out) => ({ x: p[0] + (q[0] - p[0]) * s / long + (q[1] - p[1]) * out / long, z: p[1] + (q[1] - p[1]) * s / long - (q[0] - p[0]) * out / long });
  for (const out of [0, -1.5, -3.2]) {
    const end = walk(lane(1, out), lane(31, out)), to = lane(31, out);
    assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < .02 && end.steepest < .1, `the lane at ${out}`);
  }
  assert.ok(OBSTACLES.some(({ id, polygon }) => id.startsWith('bldg_lawschool_') && polygonOverlap(lane(15, -3.2).x, lane(15, -3.2).z, polygon)));
  const { rings: [ring] } = placed('bldg_lawschool'), [first] = drawHouse('bldg_lawschool').finish().position;
  assert.ok(Number.isFinite(first) && ring.every(({ x, z }) => !canOccupy({ x, z, y: foot })));
  // Up its stairs and up its ramp, to the doors; one stands on what is drawn.
  const door = lawAt(1.7, .4), stairs = walk(lawAt(1.7, STAIRS_FOOT + 1), door), ramp = (LAW_RAMP.sides[0] + LAW_RAMP.sides[1]) / 2;
  assert.ok(Math.hypot(stairs.x - door.x, stairs.z - door.z) < .02 && Math.abs(lawWalk(door.x, door.z) - STAIRS.high) < 1e-9 && stairs.steepest < .12, `${stairs.steepest}`);
  const head = lawAt(STAIRS.from + .6, ramp), up = walk(lawAt(LAW_RAMP.from - .5, ramp), head);
  assert.ok(Math.hypot(up.x - head.x, up.z - head.z) < .02 && up.steepest < .1, `${up.steepest}`);
}));

test('the garden with the fountain is reached over its stair, its ramp and from the lower road, and nobody falls into it', () => shown(() => {
  const { FLOOR, FOUNTAIN_WAYS, fountainHills, fountainLevel, LAMPS, RAMPS, STAIR, stairLevel, TABLES } = garden, { promenadeHills } = front, at = (u, v) => frontAt(u, v);
  for (const way of FOUNTAIN_WAYS) for (const chain of [way, way.toReversed()]) for (let i = 1; i < chain.length; i++) {
    const from = at(...chain[i - 1]), to = at(...chain[i]), end = walk(from, to);
    assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < .02, `${chain[i - 1]} to ${chain[i]} ends at ${frontOf(end.x, end.z).map(n => n.toFixed(1))}`);
    assert.ok(end.steepest < .22, `a step of ${end.steepest.toFixed(2)} on the way from ${chain[i - 1]} to ${chain[i]}`);
  }
  // The floor is level, five metres below the promenade; the hills under it stay out of sight.
  let looked = 0;
  for (let u = 58; u < 70; u += .7) for (let v = -20; v < -6; v += .7) {
    const { x, z } = at(u, v); looked++;
    assert.ok(Math.abs(drawn(x, z) - FLOOR) < .02 && fountainLevel(u, v, promenadeHills(u)) === FLOOR, `${drawn(x, z)} at ${u}, ${v}`);
  }
  assert.ok(looked > 300 && promenadeHills(60) - FLOOR > 1.6 && Math.abs(stairLevel(STAIR.top) - TERRACE.floor) < .01);
  for (let u = 45; u < 75.3; u += .9) for (let v = -28.2; v < -.2; v += .9) { const { x, z } = at(u, v); assert.ok(Math.abs(field.heightAt(x, z) - frontGround(x, z)) < .006, `the ground at ${u}, ${v}`); assert.ok(Number.isFinite(fountainHills(u, v, promenadeHills(u)))); }
  // The ramp turns once, half way down.
  const down = [-.5, -4.5, -8.5].map(v => fountainLevel((RAMPS.middle(v) + RAMPS.outer(v)) / 2, v, promenadeHills(76))), back = [-8.5, -5.8, -2.8].map(v => fountainLevel((RAMPS.inner(v) + RAMPS.middle(v)) / 2, v, promenadeHills(74)));
  assert.ok([...down, ...back].every((y, i, all) => !i || y < all[i - 1]), `${down} ${back}`);
  // Today's walls and beds are gone, its benches stand, and what is new can be walked around.
  assert.ok(OBSTACLES.some(garden.isOldGarden) && !keptSolids(OBSTACLES).some(garden.isOldGarden) && keptSolids(OBSTACLES).filter(({ id }) => id.startsWith('library_garden_bench_')).length === 4);
  for (const [u, v] of [garden.FOUNTAIN.at, ...TABLES]) { const { x, z } = at(u, v); assert.ok(!canOccupy({ x, z, y: roadviewGroundHeight(x, z) + foot }), `${u}, ${v}`); }
  for (const [u, v] of LAMPS) assert.ok(Math.abs(fountainLevel(u, v, promenadeHills(u)) - FLOOR) < .1, `a lamp at ${u}, ${v}`);
}));

test('the guide leads up the stairs, and around the house instead of through it', () => {
  const guide = finish(guideSteps()), place = createMiniMapDataSource().poiRegistry().list({ includeHidden: true }).find(({ poiId }) => poiId === 'poi.jungseok');
  const target = guide.poiTarget(place), [u, v] = frontOf(target.approach.x, target.approach.z);
  assert.ok(Math.abs(u - FRONT_DOOR[0]) + Math.abs(v - FRONT_DOOR[1]) < 1e-9 && target.arrivalRadius === AT_DOOR);
  // Wherever it lets go of somebody, the game offers to go in: the whole circle in which one has arrived lies in that of the entrance.
  const { x, z } = shown(() => JEONGSEOK_ENTRANCE.position); assert.ok(Math.hypot(target.approach.x - x, target.approach.z - z) + AT_DOOR < JEONGSEOK_ENTRANCE.radius - .05);
  const walls = keptSolids(OBSTACLES).concat(solids.solids).filter(({ polygon, minY = 0, maxY = 0 }) => polygon?.length > 2 && maxY >= 1.2 && minY <= .5);
  for (const from of [{ x: 0, z: -90 }, { x: 50, z: -14 }, { x: 20, z: 60 }, { x: -35, z: -49 }, { x: -60, z: -10 }, { x: 140, z: 100 }]) {
    const { points, mode } = guide.solver.solve(from, target.approach), last = points.slice(-3);
    assert.equal(mode, 'NETWORK');
    for (let i = 1; i < last.length; i++) for (let k = 0; k <= 40; k++) {
      const x = last[i - 1].x + (last[i].x - last[i - 1].x) * k / 40, z = last[i - 1].z + (last[i].z - last[i - 1].z) * k / 40;
      assert.ok(!walls.some(({ polygon }) => polygon.every(({ x: a, z: b }, n) => { const { x: c, z: d } = polygon[(n + 1) % polygon.length]; return ((c - a) * (z - b) - (d - b) * (x - a)) * orientation(polygon) > 0; })), `from ${from.x}, ${from.z} through a wall at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});
const orientation = polygon => Math.sign(polygon.reduce((sum, p, i) => { const q = polygon[(i + 1) % polygon.length]; return sum + p.x * q.z - q.x * p.z; }, 0));

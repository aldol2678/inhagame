import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { canOccupy, moveAroundObstacles, resolveHeight } from '../src/world-collision.js';

// Behind 본관 while the look is shown: two terraces above a road, a bridge that people walk on and below, and the aircraft on its lawn.
await nullApp();
const [back, { createSolids, keptSolids, addedSolids }, { loadLiftField }, { guideSteps }, { finish }, { AIRCRAFT, aircraftSolids, isOldAircraft }, { hillGround, hillWalk }, { drawHouse, PLANNED }, { Shell, moved }] = await Promise.all([
  'hall-back', 'solids', 'lift', 'guide', 'steps', 'aircraft', 'raised-ground', 'building-plans', 'building-shapes'
].map(name => import(`../src/anime-canal/${name}.js`)));
const { backAt, backGround, backOf, BACK_WAYS, BRIDGE, CLIMB, EAST, FLOOR, lowerRoad, PATH, PILLARS, PITS, ROAD_MOVES, rightWay, SQUARE, STAIRS, WEST } = back;
const field = loadLiftField(), foot = WALK_SHAPE.footOffset, player = { x: 0, y: foot, z: -118 }, solids = createSolids({ getPlayerPosition: () => player });
const shown = run => { solids.setActive(true); try { return run(); } finally { Object.assign(player, { x: 0, y: foot, z: -118 }); solids.setActive(false); } };
/** Somebody who stands behind the house at (u, b), at a height above the lawns of the canal, or on the ground. */
function stands(u, b, level = null) {
  const { x, z } = backAt(u, b);
  Object.assign(player, { x, z, y: (level ?? field.heightAt(x, z)) - field.heightAt(x, z) + foot });
  return Object.assign(player, { y: roadviewGroundHeight(x, z) + foot });
}
const levelOf = ({ x, y, z }) => y - foot + field.heightAt(x, z);
/** Walks on as the game does: a step in the plane, then onto the ground at that place, which may ask how high one is. */
function walk(chain, step = .12) {
  let steepest = 0;
  for (const place of chain) {
    const to = backAt(...place), from = { ...player }, many = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / step));
    for (let k = 0; k < many; k++) {
      const before = levelOf(player), next = moveAroundObstacles(player, (to.x - from.x) / many, (to.z - from.z) / many);
      Object.assign(player, { x: next.x, z: next.z });
      player.y = roadviewGroundHeight(player.x, player.z) + foot;
      steepest = Math.max(steepest, Math.abs(levelOf(player) - before));
    }
  }
  const [u, b] = backOf(player.x, player.z);
  return { u, b, level: levelOf(player), steepest };
}
const arrives = ({ u, b, level, steepest }, [tu, tb], height, what) => {
  assert.ok(Math.hypot(u - tu, b - tb) < .03, `${what} ends at ${u.toFixed(2)}, ${b.toFixed(2)}`);
  assert.ok(Math.abs(level - height) < .06, `${what} ends ${level.toFixed(2)} above the lawns instead of ${height}`);
  assert.ok(steepest < .2, `a step of ${steepest.toFixed(2)}: ${what}`);
};

test('the hills behind 본관 are stored as they were planned', () => {
  let looked = 0;
  for (let u = -34; u < 28; u += .7) for (let b = 13; b < 28.5; b += .7) {
    const { x, z } = backAt(u, b);
    looked++;
    assert.ok(Math.abs(field.heightAt(x, z) - backGround(x, z)) < .006, `the ground at ${u.toFixed(1)}, ${b.toFixed(1)}: ${field.heightAt(x, z)}`);
    assert.equal(hillGround(x, z), backGround(x, z));
  }
  assert.ok(looked > 1900, `${looked}`);
});

test('one climbs from the road to both terraces, and to the lane and the lawn beside them', () => shown(() => {
  for (const [k, [u0, u1]] of STAIRS.entries()) {
    const u = (u0 + u1) / 2, foot = [u, 25.4], top = [u, 21.2];
    stands(...foot); arrives(walk([top]), top, FLOOR, `stair ${k}`); arrives(walk([foot]), foot, lowerRoad(u), `down stair ${k}`);
  }
  const way = [(PATH.sides[0] + PATH.sides[1]) / 2, 19.6], road = [way[0], 25.2];
  stands(...road); arrives(walk([way]), way, PATH.low, 'the stair beside the lawn of 우남호'); arrives(walk([road]), road, field.heightAt(...Object.values(backAt(...road))), 'back up that stair');
  // Across the terraces, around what stands on them.
  stands(-23.65, 20, FLOOR); arrives(walk([[-23.65, 19.4], [-13, 19.4], [-13, 20.4], [-10, 20.4]]), [-10, 20.4], FLOOR, 'the western terrace');
  stands(9.3, 20, FLOOR); arrives(walk([[9.3, 18.6], [21.25, 18.6], [24.8, 18.6], [24.8, 13.4]]), [24.8, 13.4], FLOOR, 'the eastern terrace');
  for (const [k, line] of BACK_WAYS.entries()) for (const chain of [line, line.toReversed()]) { stands(...chain[0]); const end = walk(chain.slice(1)); assert.ok(Math.hypot(end.u - chain.at(-1)[0], end.b - chain.at(-1)[1]) < .03 && end.steepest < .2, `way ${k} ends at ${end.u.toFixed(1)}, ${end.b.toFixed(1)}, ${end.steepest.toFixed(2)}`); }
}));

test('people walk over the bridge and through below it, each on a floor of their own', () => shown(() => {
  const u = -3.4, under = [[-9, 25.7], [4, 25.7]], over = [[u, 34], [u, 31], [u, 24]];
  // Out of the square, down the steps, to the glass doors of the great hall and back.
  stands(u, 36.9); arrives(walk(over), over.at(-1), BRIDGE.deck, 'the way over the bridge'); assert.equal(canOccupy(player), true);
  arrives(walk(over.toReversed().slice(1)), over[0], SQUARE, 'the way back');
  stands(...under[0]); arrives(walk([under[1]]), under[1], lowerRoad(4), 'the way below the bridge');
  // At one place two floors: whoever is on the road stays there, whoever stands on the bridge does too, and whoever jumps below it bumps their head.
  for (const b of [22.8, 25.7, 28]) {
    const { x, z } = backAt(u, b), low = stands(u, b), road = levelOf(low);
    assert.ok(Math.abs(road - lowerRoad(u)) < .35 && Math.abs(roadviewGroundHeight(x, z)) < .1, `${road} on the road at ${b}`);
    assert.ok(resolveHeight(player, player.y + 5) < BRIDGE.under - field.heightAt(x, z) + foot + .1, 'the underside of the bridge');
    assert.ok(Math.abs(levelOf(stands(u, b, BRIDGE.deck)) - BRIDGE.deck) < .01, `on the bridge at ${b}`);
  }
  // Its walls hold.
  for (const side of [-1, 1]) { stands(u, 26, BRIDGE.deck); const at = (BRIDGE.sides[0] + BRIDGE.sides[1]) / 2; walk([[at, 26]]); const end = walk([[at + side * 6, 26]]); assert.ok(end.u > BRIDGE.sides[0] && end.u < BRIDGE.sides[1] && end.level > BRIDGE.deck - .02, `over the wall to ${end.u.toFixed(1)}`); }
}));

test('nobody falls into the pits along the house, off a terrace or down the bank', () => shown(() => {
  const step = .25, u0 = -36, b0 = -4, many = [264, 184], seen = new Set(), queue = [];
  let moves = 0;
  const start = (u, b, level) => { const { y } = stands(u, b, level); queue.push([Math.round((u - u0) / step), Math.round((b - b0) / step), y]); };
  start(-20, 26); start(-20, 16, FLOOR); start(17, 18.5, FLOOR); start(-3.5, 25, BRIDGE.deck); start(-2, 37.5); start(28.25, 8); start(-33, 5);
  while (queue.length) {
    const [i, k, y] = queue.pop(), p = backAt(u0 + i * step, b0 + k * step), high = y - foot + field.heightAt(p.x, p.z);
    for (const [du, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [n, m] = [i + du, k + db], [u, b] = [u0 + n * step, b0 + m * step];
      if (n < 0 || m < 0 || n > many[0] || m > many[1]) continue;
      const q = backAt(u, b);
      Object.assign(player, { x: p.x, z: p.z, y });
      const end = moveAroundObstacles(player, q.x - p.x, q.z - p.z);
      if (Math.hypot(end.x - q.x, end.z - q.z) > .03 || !canOccupy({ ...q, y })) continue;
      const next = roadviewGroundHeight(q.x, q.z) + foot, level = next - foot + field.heightAt(q.x, q.z);
      moves++;
      // The bank beside the bridge is a steep lawn; before the house the game has low steps of its own.
      assert.ok(Math.abs(level - high) < (b > 29 || b < 0 ? .42 : .32), `${high.toFixed(2)} to ${level.toFixed(2)} at ${u}, ${b}`);
      assert.ok(!PITS.some(ring => { const [us, bs] = [0, 1].map(axis => ring.map(at => at[axis])); return u > Math.min(...us) + .1 && u < Math.max(...us) - .1 && b > Math.min(...bs) + .1 && b < Math.max(...bs) - .1; }), `in a pit at ${u}, ${b}`);
      const id = `${n},${m},${Math.round(level * 2)}`;
      if (!seen.has(id) && canOccupy({ ...q, y: next })) { seen.add(id); queue.push([n, m, next]); }
    }
  }
  assert.ok(moves > 80_000, `${moves}`);
}));

test('the great hall, its pillars and 우남호 stand where the look shows them', () => {
  const kept = keptSolids(OBSTACLES), added = aircraftSolids();
  assert.ok(OBSTACLES.some(isOldAircraft) && !kept.some(isOldAircraft) && kept.length < OBSTACLES.length);
  assert.ok(added.length > 15 && added.every(({ polygon }) => polygon.every(({ x, z }) => Math.hypot(x - AIRCRAFT.x, z - AIRCRAFT.z) < AIRCRAFT.reach + 1)));
  shown(() => {
    for (const u of PILLARS.at) { const { x, z } = backAt(u, PILLARS.b); assert.ok(!canOccupy({ x, z, y: foot }), `the pillar at ${u}`); }
    for (const [u, b] of [[-8.6, 15], [0, 20.4]]) { const { x, z } = backAt(u, b); assert.ok(!canOccupy({ x, z, y: foot }), `the hall at ${u}, ${b}`); }
    // One walks around the aircraft, on grass; not through its wheels.
    assert.ok(canOccupy({ ...AIRCRAFT.view, y: roadviewGroundHeight(AIRCRAFT.view.x, AIRCRAFT.view.z) + foot }));
    const wheel = added.find(({ id }) => id === 'woonam_wheel_1').polygon, middle = { x: wheel.reduce((sum, { x }) => sum + x / 4, 0), z: wheel.reduce((sum, { z }) => sum + z / 4, 0) };
    assert.ok(!canOccupy({ ...middle, y: foot }));
  });
  // The guide leads before its nose, and up to the stairs of the terraces.
  const guide = finish(guideSteps()), poi = createMiniMapDataSource().poiRegistry().list({ includeHidden: true }).find(({ poiId }) => poiId === 'poi.woonam-aircraft'), target = guide.poiTarget(poi), gate = { x: 0, z: -90 };
  assert.ok(Math.hypot(target.approach.x - AIRCRAFT.view.x, target.approach.z - AIRCRAFT.view.z) < 1e-9 && target.x === AIRCRAFT.x && target.z === AIRCRAFT.z && target.arrivalRadius < 4);
  for (const goal of [target.approach, backAt(-23.65, 19.6), backAt(9.3, 18.6), backAt(-41.4, 38.6)]) {
    const way = guide.solver.solve(gate, goal);
    assert.ok(way.ok && way.mode === 'NETWORK' && Math.hypot(way.points.at(-1).x - goal.x, way.points.at(-1).z - goal.z) < 1.5, `to ${goal.x.toFixed(1)}, ${goal.z.toFixed(1)}`);
  }
});

test('the road behind 본관 is moved to its real line, and no other', () => {
  const at = place => { const { x, z } = backAt(...place); return [x, z]; };
  for (const [from, to] of ROAD_MOVES) { const [[x, z]] = rightWay([at(from)]), [tx, tz] = at(to); assert.ok(Math.hypot(x - tx, z - tz) < .1, `${from}`); }
  for (const line of [[[0, 0], [10, 4]], [at([-40, 41]), at([-10, 42])], [at([46, 25]), at([60, 26])]]) assert.deepEqual(rightWay(line), line);
  assert.ok(hillWalk(...at([-15, 22.6])) > .5 && hillWalk(...at([-3.4, 30])) > .5 && hillWalk(0, -118) === null);
});

test('no wall behind the windows of a house stands out above its roof', () => {
  const cores = [], { core } = Shell.prototype;
  Shell.prototype.core = function (ring, y1, look = {}) { cores.push([moved(ring, -(look.in ?? .6), { hole: !!look.hole }), y1]); return core.call(this, ring, y1, look); };
  try {
    for (const id of PLANNED) {
      cores.length = 0;
      const shell = drawHouse(id), { position, index, normal } = shell.finish(), roofs = [];
      for (let t = 0; t < index.length; t += 3) if (normal[index[t] * 4 + 1] > 40) roofs.push([0, 1, 2].map(k => { const i = index[t + k] * 3; return [position[i], -position[i + 2], position[i + 1]]; }));
      const roofAt = (x, z) => roofs.reduce((best, [a, b, c]) => {
        const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(d) < 1e-9) return best;
        const u = ((x - a[0]) * (c[1] - a[1]) - (z - a[1]) * (c[0] - a[0])) / d, v = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / d;
        return u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6 ? best : Math.max(best, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v);
      }, -9);
      for (const [ring, top] of cores) ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], many = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / .7));
        for (let k = 0; k <= many; k++) { const x = p.x + (q.x - p.x) * k / many, z = p.z + (q.z - p.z) * k / many; assert.ok(roofAt(x, z) - (shell.floor ?? 0) > top - .01, `${id}: ${top} under a roof of ${roofAt(x, z).toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
      });
    }
  } finally { Shell.prototype.core = core; }
  assert.ok(addedSolids().some(({ id }) => id.startsWith('hall_back_')));
});

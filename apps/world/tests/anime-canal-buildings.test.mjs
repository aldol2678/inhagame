import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { BUILDINGS } from '../src/basic-campus.js';
import { FACILITIES } from '../src/campus-facilities.js';
import { OBSTACLES, WORLD_BOUNDS } from '../src/campus-layout.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { STYLES, stylePixels, STYLE_TEXELS } from '../src/anime-canal/building-styles.js';
import { insideRing } from '../src/anime-canal/campus-map.js';
import { HALL_BANK, hallStrip } from '../src/anime-canal/hall-front.js';
import { addedSolids, keptSolids, raisedWalk } from '../src/anime-canal/solids.js';
import { HOUSE_MOVE } from '../src/anime-canal/library-frame.js';
import { LIFT_HOUSES } from '../src/anime-canal/lift-data.js';
import { MAIN_HALL_APPROACH } from '../src/main-hall-approach.js';

// The houses of the anime look as plain numbers, and what they take the place of.
const { pc, app } = await nullApp();
const [{ drawHouse, ON_FLAT, ON_HILLS, PLANNED }, { createAnimeBuildings }, { collectGround }, { layRoads }, { parted }, { loadLiftField }, { CampusChunkRenderer }, { RenderChunkRegistry }, { buildCampusFacilities }] =
  await Promise.all([import('../src/anime-canal/building-plans.js'), import('../src/anime-canal/buildings.js'), import('../src/anime-canal/ground-tiles.js'), import('../src/anime-canal/road-plan.js'), import('../src/anime-canal/road-tools.js'), import('../src/anime-canal/lift.js'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js'), import('../src/facility-blockout.js')]);
const campus = new pc.Entity('CampusCoordinateFrame'), registry = new RenderChunkRegistry();
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const { base } = new CampusChunkRenderer(app, campus, registry), streamed = new pc.Entity('streamed');
campus.addChild(streamed);
for (const tier of ['NEAR', 'DETAIL']) buildCampusFacilities(streamed, registry.chunks.flatMap(({ facilities }) => facilities), tier);
const HOUSES = PLANNED.filter(id => !ON_HILLS.includes(id)), houses = new Map(HOUSES.map(id => { const shell = drawHouse(id); return [id, { shell, ...shell.finish() }]; }));

/** The triangles of a drawn house in campus coordinates. */
const trianglesOf = ({ position, index }) => Array.from({ length: index.length / 3 }, (_, t) => [0, 1, 2].map(k => { const i = index[t * 3 + k] * 3; return [position[i], position[i + 1], -position[i + 2]]; }));
const cross = ([a, b, c]) => {
  const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};
/** Points on a triangle, about `gap` apart. */
function* pointsOn([a, b, c], gap = .4) {
  const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = Math.min(40, Math.max(2, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v)) / gap)));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) yield a.map((p, k) => p + u[k] * i / n + v[k] * j / n);
}

test('all houses of the campus are drawn, light enough for a phone', () => {
  const known = [...BUILDINGS, ...FACILITIES.filter(({ kind }) => kind === 'building')].map(({ id }) => id);
  assert.deepEqual([...HOUSES].sort(), known.filter(id => !id.startsWith('fac_')).sort());
  assert.ok(HOUSES.every(id => LIFT_HOUSES[id] !== undefined), 'each has a floor level of its own');
  const triangles = [...houses.values()].reduce((sum, { index }) => sum + index.length / 3, 0);
  assert.ok(triangles > 20_000 && triangles < 36_000, `${triangles}`);
});

test('walls and roofs are whole numbers and triangles that face outwards', () => {
  for (const [id, house] of houses) {
    const { count, position, normal, color, cell, span, index } = house;
    assert.ok(count < 65536 && index instanceof Uint16Array, `${id}: ${count} corners`);
    for (const list of [position, cell, span]) assert.ok(list.every(Number.isFinite), id);
    assert.deepEqual([position.length, normal.length, color.length, cell.length, span.length].map(n => n / count), [3, 4, 4, 4, 4]);
    let thin = 0;
    for (let t = 0; t < index.length; t += 3) {
      const at = [0, 1, 2].map(k => [...position.subarray(index[t + k] * 3, index[t + k] * 3 + 3)]), n = cross(at);
      if (Math.hypot(...n) < 1e-7) { thin++; continue; }
      const way = [0, 1, 2].map(i => [0, 1, 2].reduce((sum, k) => sum + normal[index[t + k] * 4 + i], 0));
      assert.ok(n.reduce((sum, v, i) => sum + v * way[i], 0) > 0, `${id}: triangle ${t / 3} shows its back`);
    }
    assert.ok(thin < 6, `${id}: ${thin} triangles without a surface`);
  }
});

test('every wall says which style it wears and how many bays it has', () => {
  const styles = Object.keys(STYLES).length;
  assert.ok(styles <= 128 && stylePixels().length === styles * STYLE_TEXELS * 4 && stylePixels().every(Number.isFinite));
  for (const [id, { span, count }] of houses) for (let i = 0; i < count; i++) {
    const [top, eave, seed, packed] = span.subarray(i * 4, i * 4 + 4), bays = Math.floor(packed / 128) % 256, floors = Math.floor(packed / 32768);
    assert.ok(Number.isInteger(packed) && packed < 2 ** 24 && packed % 128 < styles && bays < 200 && floors < 40, `${id}: ${packed}`);
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 61 && eave >= 0 && top > 0, `${id}: ${top} ${eave} ${seed}`);
  }
});

test('nothing solid is drawn where people walk today', () => {
  // Up to the head of a person: past the walls they bump into there may only be what stands there today, and the rocks on the bank.
  const key = (x, z) => (Math.round(x * 2) + 2048) * 4096 + Math.round(z * 2) + 2048;
  const inTheWay = (x, y, z, ground = roadviewGroundHeight(x, z)) => y - ground > .3 && y - ground < 1;
  // On the terrace before 정석 and the stairs of 로스쿨관 people stand higher while the look is shown; heights of a house count from its own floor.
  const raised = raisedWalk(), hills = loadLiftField(), groundAt = (id, x, z) => { const high = raised(x, z); return high === null ? undefined : high + hills.heightAt(x, z) - LIFT_HOUSES[id]; };
  const walls = [...keptSolids(OBSTACLES), ...addedSolids()].map(({ polygon, minX, maxX, minZ, maxZ }) => {
    const ring = polygon ?? [{ x: minX, z: minZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }, { x: minX, z: maxZ }], [x0, x1, z0, z1] = ['x', 'z'].flatMap(axis => { const at = ring.map(p => p[axis]); return [Math.min(...at) - .5, Math.max(...at) + .5]; });
    return { ring, near: (x, z) => x > x0 && x < x1 && z > z0 && z < z1 };
  });
  const segment = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
  const free = new Map(), open = new Map();      // for every half unit: whether it lies past the walls; and what is drawn there
  const isFree = (x, z) => {
    const here = key(x, z);
    if (!free.has(here)) { const [u, v] = [x, z].map(n => Math.round(n * 2) / 2); free.set(here, !walls.some(({ ring, near }) => near(u, v) && (insideRing(u, v, ring) || ring.some((p, i) => segment(u, v, p, ring[(i + 1) % ring.length]) < .36)))); }
    return free.get(here);
  };
  for (const [id, house] of houses) for (const corners of trianglesOf(house)) for (const [x, y, z] of Math.min(...corners.map(([, y]) => y)) > 2.8 ? [] : pointsOn(corners, .2)) {
    if (y < .3 || y > 2.8 || x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX || z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ || !isFree(x, z) || open.has(key(x, z)) || !inTheWay(x, y, z, groundAt(id, x, z))) continue;
    if (id !== 'bldg_01' || y > .9) open.set(key(x, z), `${id} at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
  }
  assert.ok(free.size > 4000 && open.size > 50, `${free.size} places looked at, ${open.size} to compare`);
  // Around each of them lie the places where today's part may stand.
  const around = new Map();
  for (const here of open.keys()) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const there = here + i * 4096 + j; around.set(there, [...around.get(there) ?? [], here]); }
  const place = new pc.Vec3(), back = campus.getWorldTransform().clone().invert();
  for (const root of [base, streamed]) root.forEach(node => {
    for (const { mesh } of node.render?.meshInstances ?? []) {
      const from = [], index = [], matrix = back.clone().mul(node.getWorldTransform());
      mesh.getPositions(from); mesh.getIndices(index);
      const at = i => { matrix.transformPoint(place.set(from[i * 3], from[i * 3 + 1], from[i * 3 + 2]), place); return [place.x, place.y, place.z]; };
      for (let t = 0; t < index.length; t += 3) {
        const corners = [at(index[t]), at(index[t + 1]), at(index[t + 2])], ys = corners.map(([, y]) => y);
        if (Math.max(...ys) < .3 || Math.min(...ys) > 2.8) continue;
        for (const [x, y, z] of pointsOn(corners)) {
          if (!inTheWay(x, y, z)) continue;
          for (const here of around.get(key(x, z)) ?? []) open.delete(here);
          // 정석 stands a few metres further on: its walls are compared with today's at the same place of the house.
          for (const here of around.get(key(x + HOUSE_MOVE[0], z + HOUSE_MOVE[1])) ?? []) if (open.get(here)?.startsWith('bldg_jungseok ')) open.delete(here);
        }
      }
    }
  });
  assert.deepEqual([...open.values()], [], 'people would walk through this');
});

test('the great stairs of 본관 lie on the bank people walk up, as solid steps', () => {
  const front = trianglesOf(drawHouse('bldg_01_front').finish()), field = loadLiftField(), { crown, toe, steps, flights } = HALL_BANK;
  const place = (x, z) => MAIN_HALL_APPROACH.frame.local({ x, z }), treads = new Set();
  for (const corners of front) {
    const [x, y, z] = [0, 1, 2].map(k => corners.reduce((sum, corner) => sum + corner[k], 0) / 3), { u, out } = place(x, z), along = u - MAIN_HALL_APPROACH.frame.length / 2;
    const flat = Math.max(...corners.map(corner => corner[1])) - Math.min(...corners.map(corner => corner[1])) < 1e-4;
    if (!flat || out < crown || out > toe || !flights.some(([u0, u1]) => along > u0 && along < u1)) continue;
    treads.add(y.toFixed(3));
    assert.ok(Math.abs(y - field.heightAt(x, z)) < .16, `a tread at ${along.toFixed(1)}, ${out.toFixed(1)} lies ${(y - field.heightAt(x, z)).toFixed(2)} from the ground`);
  }
  assert.equal(treads.size, steps);
  // The ground is cut out below them, or it would show through the rear half of every tread.
  const [[u0, u1]] = flights, scene = layRoads(collectGround(base)), { corners } = scene.faces, [middle] = hallStrip((u0 + u1) / 2, (u0 + u1) / 2, (crown + toe) / 2, (crown + toe) / 2);
  const over = t => { const at = [0, 3, 6].map(k => [corners[t * 9 + k], corners[t * 9 + k + 2]]), side = at.map(([x, z], i) => { const [p, q] = at[(i + 1) % 3]; return Math.sign((p - x) * (middle[1] - z) - (q - z) * (middle[0] - x)); }); return Math.abs(side[0] + side[1] + side[2]) === 3; };
  assert.ok(!Array.from({ length: scene.faces.count }, (_, t) => t).some(over), 'there is still ground below the stairs');
});

test('a hole in the ground takes away what lies inside it and nothing else', () => {
  const area = ring => Math.abs(ring.reduce((sum, [x, , z], i) => { const [p, , q] = ring[(i + 1) % ring.length]; return sum + x * q - p * z; }, 0)) / 2;
  const big = [[0, 1, 0], [10, 1, 0], [0, 3, 10]], hole = [[1, 1], [3, 1], [3, 2], [1, 2]];
  for (const ring of [hole, hole.toReversed()]) for (const corners of [big, big.toReversed()]) {
    const pieces = parted(corners, ring).around;
    assert.ok(Math.abs(pieces.reduce((sum, piece) => sum + area(piece), 0) - (area(big) - 2)) < 1e-9);
    assert.ok(pieces.flat().every(([, y, z]) => Math.abs(y - 1 - z * .2) < 1e-9), 'the pieces stay in the plane of the triangle');
  }
  assert.equal(parted(big, [[20, 20], [21, 20], [21, 21]]), null, 'a triangle elsewhere stays whole');
  assert.deepEqual(parted([[1.2, 0, 1.2], [2, 0, 1.2], [1.2, 0, 1.8]], hole).around, [], 'nothing is left of one inside');
});

test('today\'s shells give way, and steps, ways and signs stay', () => {
  const buildings = createAnimeBuildings({ app, heightAt: loadLiftField().heightAt });
  assert.equal(buildings.status().houses, PLANNED.length);
  const names = new Map(), rings = [...houses.values()].flatMap(({ shell }) => shell.blocks.map(({ ring }) => ring));
  for (const root of [base, streamed]) root.forEach(node => { if (node.render) names.set(node.name, node); });
  const goes = name => { assert.ok(names.has(name), `${name} is no part of today's campus`); return buildings.replaces(names.get(name)); };
  for (const name of ['bldg_01', 'bldg_01_roof', 'bldg_05_body_0', 'bldg_05_roof_0', 'bldg_02_south_body_0', 'bldg_dorm1_body_0', 'bldg_hitech_tower']) if (names.has(name)) assert.ok(goes(name), name);
  for (const name of ['student_center_plaza_lettering']) assert.ok(!goes(name), name);
  // The stairs of 본관 and 정석 go with the hills: on flat ground today's stay, and nothing is drawn in their place.
  const stairs = [...names.keys()].filter(name => /^hall_(stone_foundation|grand_stair_.*)$|^library_canonical_approaches_/.test(name)), flat = createAnimeBuildings({ app, hills: false });
  assert.ok(stairs.length > 6 && stairs.every(goes) && !stairs.some(name => flat.replaces(names.get(name))));
  // There the front of 학생회관 stays as well, and a house without one is drawn behind it.
  assert.deepEqual(ON_FLAT, ['bldg_07_flat']); assert.equal(flat.status().houses, HOUSES.length + ON_FLAT.length);
  flat.destroy();
  // Whatever of today still rises high above a house would show through the new one.
  const left = [];
  for (const [name, node] of names) {
    if (buildings.replaces(node)) continue;
    for (const { aabb } of node.render.meshInstances) if (aabb.center.y + aabb.halfExtents.y > 5 && rings.some(ring => insideRing(aabb.center.x, -aabb.center.z, ring))) left.push(name);
  }
  assert.deepEqual([...new Set(left)].sort(), [], 'still standing inside a new house');
  buildings.destroy();
});

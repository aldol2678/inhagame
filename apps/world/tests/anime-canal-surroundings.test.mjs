import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { insideRing } from '../src/anime-canal/campus-map.js';
import { finish } from '../src/anime-canal/steps.js';
import { CORE, realMap, stretch, within } from '../src/anime-canal/real-map.js';
import { TOWN_MAP, townMapSteps } from '../src/anime-canal/town-map.js';
import { beyond } from '../src/anime-canal/town-plan.js';

// What surrounds the campus as the open map has it: streets, houses, greens.
await nullApp();
const [{ parted }, { letteringLevel, neighbourHouses, neighbourSteps }, { MARKET_SIGNS }, { campusNavPolylines }] =
  await Promise.all([import('../src/anime-canal/road-tools.js'), import('../src/anime-canal/neighbours.js'), import('../src/back-market-layout.js'), import('../src/navigation/campus-navigation.js')]);
const map = realMap(), at = points => points.map(([x, z]) => ({ x, z }));
const lengthOf = points => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
const areaOf = ring => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const toSegment = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
};
const crossing = (a, b, c, d) => { const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b); };
/** How far a line stays away from a house. */
const gapTo = (ring, a, b) => insideRing(a[0], a[1], at(ring)) ? 0 : ring.reduce((least, p, i) => {
  const q = ring[(i + 1) % ring.length];
  return crossing(p, q, a, b) ? 0 : Math.min(least, toSegment(p, a, b), toSegment(a, p, q), toSegment(b, p, q));
}, Infinity);

test('the baked map is what the script makes of its source, and the source names its licences', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [new URL('../scripts/bake-anime-real-map.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }));
  const source = readFileSync(new URL('../data/reality/evidence/surroundings/source.json', import.meta.url), 'utf8');
  for (const words of ['ODbL', 'OpenStreetMap', 'CC-BY-4.0', 'Contains modified Copernicus Sentinel data']) assert.ok(source.includes(words), words);
});

test('the streets hang together: from any of them one can drive to the others', () => {
  const parent = new Map(), find = key => { while (parent.get(key) !== key) key = parent.get(key); return key; };
  for (const { points } of map.streets) for (const [i, p] of points.entries()) {
    if (!parent.has(p.join())) parent.set(p.join(), p.join());
    if (i) parent.set(find(p.join()), find(points[i - 1].join()));
  }
  const lengths = new Map();
  for (const { points } of map.streets) { const key = find(points[0].join()); lengths.set(key, (lengths.get(key) ?? 0) + lengthOf(points)); }
  const all = [...lengths.values()], sum = all.reduce((a, b) => a + b);
  assert.ok(Math.max(...all) > sum * .92, `${Math.max(...all)} of ${sum}`);
  for (const { points, open, wide } of map.streets) {
    assert.ok(points.length > 1 && points.flat().every(Number.isFinite) && wide > 0);
    for (const [from, to] of open) { assert.ok(from >= 0 && to > from && to <= lengthOf(points) + .2); assert.ok(Math.abs(lengthOf(stretch(points, from, to)) - (to - from)) < .2); }
  }
});

test('no house of the map stands on a street, on one of the game or in the way of anybody', () => {
  // The café beside 5호관, the annex behind 60주년기념관 and the low block in the yard of 2호관 are missing in the game.
  const routes = campusNavPolylines(), onCampus = map.houses.filter(({ ring }) => ring.some(p => within(p, CORE)));
  assert.deepEqual(onCampus.map(({ ring }) => ring[0].map(Math.round)), [[30, 55], [75, 89], [110, 65]]);
  for (const { ring, look } of map.houses) {
    assert.ok(ring.length > 2 && areaOf(ring) > 1, `${look} at ${ring[0]}: ${areaOf(ring)}`);
    for (const { points, wide, name } of map.streets) for (let i = 1; i < points.length; i++) assert.ok(gapTo(ring, points[i - 1], points[i]) > wide / 2 + .1, `${look} at ${ring[0]} on ${name}`);
    for (const { id, points } of routes) for (let i = 1; i < points.length; i++) assert.ok(gapTo(ring, [points[i - 1].x, points[i - 1].z], [points[i].x, points[i].z]) > .8, `${look} at ${ring[0]} in the way of ${id}`);
  }
});

test('the houses around the campus are whole, stand on the hills and stay light', () => {
  const heightAt = (x, z) => x * .02 + z * .03, meshes = finish(neighbourSteps(heightAt));
  let triangles = 0;
  for (const { id, shell, level } of meshes) {
    const { count, position, normal, span, index } = shell.finish();
    triangles += index.length / 3;
    assert.ok(count > 0 && position.every(Number.isFinite) && normal.every(Number.isFinite) && span.every(Number.isFinite), id);
    assert.ok(index.every(k => k >= 0 && k < count), id);
    assert.ok(Number.isFinite(level) && span.every((v, k) => k % 4 !== 2 || (v >= 0 && v < 2 ** 16)), `${id}: seed and height share one number`);
  }
  assert.ok(meshes.length <= 20 && triangles > 25_000 && triangles < 45_000, `${meshes.length} meshes, ${triangles} triangles`);
  assert.equal(new Set(neighbourHouses().map(({ id }) => id)).size, neighbourHouses().length);
});

test('shop letters hang at the height of their own house', () => {
  const heightAt = (x, z) => x * .05 - z * .04, level = letteringLevel(heightAt);
  let signs = 0;
  for (const { ring, front, letters } of neighbourHouses().filter(house => house.letters)) {
    const a = ring[front], b = ring[(front + 1) % ring.length], own = heightAt((a.x + b.x) / 2, (a.z + b.z) / 2);
    for (const [x, , z] of letters) assert.ok(Math.abs(level(x, z) - own) < 1e-9, `${x}, ${z}`);
    signs++;
  }
  assert.ok(signs > MARKET_SIGNS.length * .7, `${signs} of ${MARKET_SIGNS.length}`);
});

test('the picture of the town knows its streets and greens, also where the campus ends', () => {
  const picture = finish(townMapSteps()), read = (x, z) => { const i = Math.floor((x - TOWN_MAP.minX) / TOWN_MAP.step), j = Math.floor((z - TOWN_MAP.minZ) / TOWN_MAP.step), k = (j * TOWN_MAP.columns + i) * 4; return picture.subarray(k, k + 4); };
  assert.equal(picture.length, TOWN_MAP.columns * TOWN_MAP.rows * 4);
  let streets = 0;
  for (const { kind, points, wide } of map.streets) if (kind === 'main' || kind === 'express') for (let s = 4; s < lengthOf(points) - 4; s += 9) {
    const [x, z] = stretch(points, s, s + .1)[0];
    if (beyond(x, z) < 2) continue;                    // there the ground of the campus shows it
    if (x < TOWN_MAP.minX + 6 || z < TOWN_MAP.minZ + 6 || x > TOWN_MAP.minX + TOWN_MAP.columns * TOWN_MAP.step - 6 || z > TOWN_MAP.minZ + TOWN_MAP.rows * TOWN_MAP.step - 6) continue;
    assert.ok(read(x, z)[0] < 128, `${wide} wide at ${x}, ${z}: ${read(x, z)[0]}`);
    streets++;
  }
  assert.ok(streets > 150, `${streets}`);
});

test('a piece of ground parted along a ring keeps its size', () => {
  const piece = [[0, 0, 0], [10, 0, 0], [10, 0, 10], [0, 0, 10]], flat = list => list.map(([x, , z]) => [x, z]);
  for (const ring of [[[2, 2], [8, 3], [6, 12]], [[2, 2], [6, 12], [8, 3]], [[-5, -5], [20, -5], [20, 20], [-5, 20]]]) {
    const { inner, around } = parted(piece, ring);
    assert.ok(Math.abs(areaOf(flat(inner)) + around.reduce((sum, one) => sum + areaOf(flat(one)), 0) - 100) < 1e-6);
  }
  assert.equal(parted(piece, [[20, 20], [30, 20], [25, 30]]), null);
});

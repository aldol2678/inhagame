import test from 'node:test';
import assert from 'node:assert/strict';
import { animeCanalLightState, sunDirection } from '../src/anime-canal/light-state.js';
import * as palette from '../src/anime-canal/palette.js';
import { ANIME_CANAL_ZONE as ZONE } from '../src/anime-canal/policy.js';
import { CANAL_FRAME, fromCanal, toCanal } from '../src/anime-canal/pool-frame.js';
import { PATH_RANGE, canalPool, insideRing, paintZoneMap, zoneLamps } from '../src/anime-canal/zone-map.js';
import { paintShadeMap, shadeSteps, shadowTravel } from '../src/anime-canal/shade-map.js';
import { HALL_MIRROR, MIRROR, paintMirror } from '../src/anime-canal/mirror-map.js';
import { TREE_SHAPES, planTrees } from '../src/anime-canal/tree-plan.js';
import { pickVisible } from '../src/anime-canal/view-cull.js';
import { buildingOutlines } from '../src/anime-canal/building-outlines.js';
import { campusReliefHeight } from '../src/campus-relief.js';
import { BUILDINGS, SITE_FEATURES } from '../src/basic-campus.js';
import { RenderChunkRegistry } from '../src/render-chunk-registry.js';

const clear = { cloudCover: .1, fogStart: 90, fogEnd: 700, fogType: 'linear', rainIntensity: 0 };
/** Sun `altitude` degrees above the horizon, in the evening unless told otherwise. */
const at = (altitude, weather = clear, ground, yaw = 235) => animeCanalLightState({ sunEuler: [90 - altitude, yaw, 0], artificialLightFactor: altitude < 0 ? 1 : 0 }, weather, ground);
const luma = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
const TREES = [
  { x: 14, z: -58, index: 0, bankRow: true }, { x: 18, z: -50, index: 1, bankRow: true }, { x: 38, z: -40, index: 2, bankRow: true },
  { x: 2, z: -30, index: 3 }, { x: 52, z: -70, index: 4 }, { x: 900, z: 900, index: 5 }
];

test('the palette holds plain colours only', () => {
  let colours = 0;
  const visit = value => {
    if (typeof value === 'string' && value.startsWith('#')) { colours++; assert.match(value, /^#[0-9a-f]{6}$/i); }
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit({ ...palette });
  assert.ok(colours > 60, `${colours}`);
  assert.deepEqual(palette.linear('#ffffff'), [1, 1, 1]);
});

test('day has warm sun over cool shade, and night keeps the paths readable', () => {
  const noon = at(48), sunset = at(4), night = at(-30);
  assert.ok(noon.key[0] > noon.key[2], 'warm sunlight');
  assert.ok(noon.skyFill[2] > noon.skyFill[0], 'blue shade');
  assert.ok(sunset.horizonSun[0] > sunset.horizonSun[2] * 1.5, 'a warm horizon at sunset');
  assert.ok(night.zenith[2] > night.zenith[0] * 1.5, 'a blue night, not an orange one');
  assert.ok(luma(night.skyFill) + luma(night.groundFill) > .08, 'night never goes black');
  assert.ok(luma(night.skyFill) < luma(noon.skyFill));
  assert.equal(night.lamps, 1);
  assert.equal(night.byMoon, true);
  assert.ok(night.keyDirection[1] > 0 && noon.keyDirection[1] > 0, 'the drawn light always comes from above');
});

test('the light never jumps while the clock runs', () => {
  for (const yaw of [90, 235]) {
    let last = at(70, clear, undefined, yaw);
    for (let altitude = 69.75; altitude > -60; altitude -= .25) {
      const now = at(altitude, clear, undefined, yaw);
      for (const key of ['keyStrength', 'shadow', 'stars', 'daylight'])
        assert.ok(Math.abs(now[key] - last[key]) < .13, `${key} at ${altitude}: ${last[key]} -> ${now[key]}`);
      for (const key of ['zenith', 'horizon', 'skyFill', 'groundFill', 'haze'])
        now[key].forEach((value, i) => assert.ok(Math.abs(value - last[key][i]) < .06, `${key} at ${altitude}`));
      if (now.byMoon !== last.byMoon) assert.ok(now.keyStrength < .02 && last.keyStrength < .02, 'sun and moon swap in the dark');
      last = now;
    }
  }
});

test('closed cloud softens the shadow and fog keeps its distance', () => {
  const open = at(48), closed = at(48, { ...clear, cloudCover: 1 }), fog = at(48, { ...clear, fogStart: 12, fogEnd: 90 });
  assert.ok(closed.shadow < open.shadow * .5);
  assert.ok(closed.keyStrength < open.keyStrength);
  assert.ok(luma(closed.skyFill) > luma(open.skyFill) * .6, 'overcast is grey, not dark');
  assert.equal(fog.thick, 1);
  assert.equal(fog.fogEnd, 90);
  assert.ok(open.fogEnd > 600);
  assert.equal(at(48, { ...clear, rainIntensity: 4 }, { snow: 3, wetness: -1 }).snow, 1);
  assert.equal(at(48, { ...clear, rainIntensity: 4 }, { snow: 3, wetness: -1 }).wetness, 0);
});

test('canal coordinates go there and back', () => {
  for (const [a, b] of [[0, 0], [12, -2], [-30, 7]]) {
    const world = fromCanal(a, b), back = toCanal(world.x, world.z);
    assert.ok(Math.abs(back.a - a) < 1e-9 && Math.abs(back.b - b) < 1e-9);
  }
  for (const { x, z } of canalPool()) assert.ok(Math.abs(Math.abs(toCanal(x, z).b) - CANAL_FRAME.halfWidth) < .35);
});

test('trees stand exactly where they stand today, on unchanged ground', () => {
  const plan = planTrees(TREES);
  assert.equal(plan.length, 5, 'the far tree is not converted');
  plan.forEach((tree, i) => {
    assert.deepEqual([tree.x, tree.z], [TREES[i].x, TREES[i].z]);
    assert.equal(tree.y, campusReliefHeight(tree.x, tree.z));
    assert.equal(tree.pads.length, TREE_SHAPES[tree.shape].pads.length);
    if (tree.bankRow) assert.notEqual(tree.shape, 'maple', 'the rows along the canal are clipped pines');
  });
  assert.deepEqual(planTrees(TREES), plan, 'the same campus gives the same trees');
});

/** Looks up a campus position in a painted zone map. */
const reader = (data, resolution) => (x, z) => {
  const { minX, minZ, size } = ZONE.map, at = v => Math.min(resolution - 1, Math.max(0, Math.floor(v / size * resolution)));
  const k = (at(z - minZ) * resolution + at(x - minX)) * 4;
  return [...data.subarray(k, k + 4)];
};

test('the low shelves of the real campus trees stay off the paths', () => {
  const trees = planTrees(new RenderChunkRegistry().chunks.flatMap(chunk => chunk.trees ?? []));
  const read = reader(paintZoneMap({ resolution: 512 }), 512);
  assert.ok(trees.length > 40, `${trees.length}`);
  for (const { x, y, z, shape, pads } of trees) {
    assert.ok(pads.every(pad => pad.y - pad.v - y > .5), `${shape} at ${x}, ${z} touches the ground`);
    for (const pad of pads) for (let turn = 0; turn < 8; turn++) {
      const angle = turn * Math.PI / 4, edge = read(pad.x + Math.cos(angle) * pad.r, pad.z + Math.sin(angle) * pad.r)[0];
      assert.ok(edge > 128, `${shape} at ${x}, ${z} hangs over a path`);
    }
  }
});

test('the zone map knows grass, water, paths and lamp light', () => {
  const resolution = 256, read = reader(paintZoneMap({ resolution, trees: planTrees(TREES) }), resolution);
  const lawn = read(4, -40);
  assert.ok(lawn[2] > 0, 'grass on the lawn');
  assert.ok(read(14, -58)[1] > 150, 'shade at the foot of a tree');
  const lamps = zoneLamps();
  assert.ok(lamps.length >= 6);
  assert.ok(lamps.every(({ head }) => read(head.x, head.z)[3] > 120), 'light below every lamp');
  const path = SITE_FEATURES.find(feature => feature.id === 'site_481241657').vertices, [a, b] = path.slice(-2);
  assert.ok(read((a.x + b.x) / 2, (a.z + b.z) / 2)[0] < 90, `the middle of the path is well inside its edge (range ${PATH_RANGE})`);
  assert.ok(lawn[0] > 160, 'the lawn is outside every path');
  const { x, z } = CANAL_FRAME.center;
  for (const [dx, dz, inside] of [[0, 0, true], [1, 1, true], [-1, -1, true], [12, 0, false], [-12, 0, false]])
    assert.equal(insideRing(x + dx, z + dz, canalPool()), inside, `${dx}, ${dz} from the middle of the water`);
});

test('painted shadows fall away from the sun and are the same in one go or in slices', () => {
  const pads = planTrees(TREES).flatMap(tree => tree.pads), direction = sunDirection([42, 120]);
  const scene = { direction: [direction[0], direction[1], -direction[2]], pads, prisms: buildingOutlines() };
  const whole = paintShadeMap(new Uint8Array(256 * 256), 256, scene), sliced = new Uint8Array(256 * 256).fill(9);
  let slices = 0;
  for (const _ of shadeSteps(sliced, 256, scene)) slices++;
  assert.ok(slices > 4);
  assert.deepEqual(sliced, whole);
  assert.ok(whole.some(value => value === 255));
  const travel = shadowTravel(scene.direction);
  assert.ok(travel.x * scene.direction[0] + travel.z * scene.direction[2] < 0);
  assert.ok(shadowTravel([1, .01, 0]).reach < 4, 'a low sun never draws endless shadows');
  assert.ok(paintShadeMap(new Uint8Array(64 * 64).fill(7), 64, { ...scene, direction: [0, -.4, 1] }).every(value => value === 0), 'no light, no shadow');
});

test('the water mirrors both banks', () => {
  const lamps = zoneLamps().map(lamp => ({ pole: lamp.center ?? lamp.head, head: lamp.head }));
  const data = paintMirror({ trees: planTrees(TREES), lamps }), row = MIRROR.width * MIRROR.rowHeight * 4;
  assert.equal(data.length, row * 2);
  for (const bank of [data.subarray(0, row), data.subarray(row)]) {
    let covered = 0, lit = 0;
    for (let i = 0; i < bank.length; i += 4) { if (bank[i + 3] > 200) covered++; if (bank[i + 2] > 200) lit++; }
    assert.ok(covered > 200, 'trees'); assert.ok(lit > 20, 'lamps');
  }
});

test('the mirrored main hall stands where the building stands', () => {
  const hall = BUILDINGS.find(({ id }) => id === 'bldg_01'), corners = hall.vertices.map(({ x, z }) => toCanal(x, z));
  const nearest = Math.min(...corners.map(({ a }) => a));
  assert.ok(HALL_MIRROR.along > CANAL_FRAME.halfLength, 'behind the end of the water');
  assert.ok(Math.abs(HALL_MIRROR.along - nearest) < 2);
  for (const side of [-1, 1]) {
    const wall = side * Math.max(...corners.map(({ b }) => side * b));
    assert.ok(Math.abs(HALL_MIRROR.middle + side * HALL_MIRROR.wings - wall) < 1.5, `wing ${side}`);
  }
  assert.ok(HALL_MIRROR.roof > HALL_MIRROR.wingRoof && HALL_MIRROR.wingRoof > hall.height);
});

test('only what the camera sees is drawn, and far trees use the light shape', () => {
  const view = { eye: { x: 0, y: 1, z: 0 }, forward: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 }, tanX: 1, tanY: .6 };
  const spheres = [[0, 1, -10], [0, 1, 10], [0, 1, -60], [30, 1, -5], [11, 1, -10]].map(([x, y, z]) => ({ x, y, z, radius: 2 }));
  const { near, far, key } = pickVisible(spheres, view, 30);
  assert.deepEqual(near, [0, 4], 'in front, and one that only touches the edge of the picture');
  assert.deepEqual(far, [2]);
  assert.equal(key, '0,4|2');
});

test('buildings around the canal can throw a shadow', () => {
  const outlines = buildingOutlines();
  assert.ok(outlines.length >= 2 && outlines.length < BUILDINGS.length + 60);
  for (const { ring, height } of outlines) {
    assert.ok(ring.length > 2 && height > 1);
    assert.ok(ring.every(({ x, z }) => Number.isFinite(x) && Number.isFinite(z)));
  }
});

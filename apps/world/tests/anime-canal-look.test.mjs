import test from 'node:test';
import assert from 'node:assert/strict';
import { animeCanalLightState, sunDirection } from '../src/anime-canal/light-state.js';
import * as palette from '../src/anime-canal/palette.js';
import { CANAL_FRAME, fromCanal, toCanal } from '../src/anime-canal/pool-frame.js';
import { campusLamps, canalPool, insideRing } from '../src/anime-canal/campus-map.js';
import { paintShade, shadeCanvas, shadeSteps, shadowTravel } from '../src/anime-canal/shade-map.js';
import { HALL_MIRROR, MIRROR, paintMirror } from '../src/anime-canal/mirror-map.js';
import { cloudsOf, growPlants } from '../src/anime-canal/plant-list.js';
import { createSight, pickLevels } from '../src/anime-canal/view-cull.js';
import { buildingOutlines } from '../src/anime-canal/building-outlines.js';
import { BUILDINGS } from '../src/basic-campus.js';

const clear = { cloudCover: .1, fogStart: 90, fogEnd: 700, fogType: 'linear', rainIntensity: 0 };
/** Sun `altitude` degrees above the horizon, in the evening unless told otherwise. */
const at = (altitude, weather = clear, ground, yaw = 235) => animeCanalLightState({ sunEuler: [90 - altitude, yaw, 0], artificialLightFactor: altitude < 0 ? 1 : 0 }, weather, ground);
const luma = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
const PLANTS = growPlants([
  ['dome', 'pine', 14, -58], ['pine', 'pine', 18, -50], ['shelf', 'pine', 38, -40], ['maple', 'crimson', 2, -30], ['plane', 'gold', 52, -70], ['copse', 'olive', 900, 900]
].map(([kind, colour, x, z], i) => ({ kind, colour, x, z, size: .8, yaw: i })));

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

test('the water is where the game has it', () => {
  const { x, z } = CANAL_FRAME.center;
  for (const [dx, dz, inside] of [[0, 0, true], [1, 1, true], [-1, -1, true], [12, 0, false], [-12, 0, false]])
    assert.equal(insideRing(x + dx, z + dz, canalPool()), inside, `${dx}, ${dz} from the middle of the water`);
});

test('painted shadows fall away from the sun and are the same in one go or in slices', () => {
  const pads = PLANTS.flatMap(plant => cloudsOf(plant)), direction = sunDirection([42, 120]);
  const scene = { direction: [direction[0], direction[1], -direction[2]], pads, prisms: buildingOutlines() };
  const canvas = extra => shadeCanvas({ data: new Uint8Array(200 * 180), columns: 200, rows: 180, step: .75, minX: -50, minZ: -110, ...extra });
  const whole = paintShade(canvas(), scene), sliced = canvas({ data: new Uint8Array(200 * 180).fill(9) });
  let slices = 0;
  for (const _ of shadeSteps(sliced, scene)) slices++;
  assert.ok(slices > 4);
  assert.deepEqual(sliced.data, whole);
  assert.ok(whole.some(value => value === 255));
  const both = paintShade(canvas({ data: new Uint8Array(200 * 180 * 2).fill(7), stride: 2, channel: 1 }), scene);
  assert.ok(whole.every((value, k) => both[k * 2 + 1] === value && both[k * 2] === 7), 'one channel of a shared picture');
  const travel = shadowTravel(scene.direction);
  assert.ok(travel.x * scene.direction[0] + travel.z * scene.direction[2] < 0);
  assert.ok(shadowTravel([1, .01, 0]).reach < 4, 'a low sun never draws endless shadows');
  assert.ok(paintShade(canvas({ data: new Uint8Array(200 * 180).fill(7) }), { ...scene, direction: [0, -.4, 1] }).every(value => value === 0), 'no light, no shadow');
});

test('the water mirrors both banks', () => {
  const lamps = campusLamps().map(lamp => ({ pole: lamp.center ?? lamp.head, head: lamp.head }));
  const data = paintMirror({ plants: PLANTS, lamps }), row = MIRROR.width * MIRROR.rowHeight * 4;
  assert.equal(data.length, row * 2);
  for (const bank of [data.subarray(0, row), data.subarray(row)]) {
    let covered = 0, lit = 0;
    for (let i = 0; i < bank.length; i += 4) { if (bank[i + 3] > 200) covered++; if (bank[i + 2] > 200) lit++; }
    assert.ok(covered > 200, 'trees'); assert.ok(lit > 3, 'lamps');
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

test('only what the camera sees is drawn, nearest first, in three levels of detail', () => {
  const view = { eye: { x: 0, y: 1, z: 0 }, forward: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 }, tanX: 1, tanY: .6 };
  const spheres = [[11, 1, -10], [0, 1, 10], [0, 1, -60], [30, 1, -5], [0, 1, -10], [0, 1, -400]].map(([x, y, z]) => ({ x, y, z, radius: 2 }));
  assert.deepEqual(pickLevels(spheres, view, [30, 100]), [[4, 0], [2], [5]], 'one of them only touches the edge of the picture');
  assert.deepEqual(pickLevels(spheres, view, [30, 100], 1 / 100), [[4, 0], [2], []], 'too small to see');
  assert.deepEqual(pickLevels(spheres, { ...view, raise: (x, z) => z > 50 ? 60 : 0 }, [30, 100])[1], [], 'raised out of the picture');
});

test('the lists of visible things hold for small movements only', () => {
  const view = { eye: { x: 0, y: 1, z: 0 }, forward: { x: 0, y: 0, z: -1 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 }, tanX: 1, tanY: .6 };
  const turned = degrees => ({ ...view, forward: { x: Math.sin(degrees * Math.PI / 180), y: 0, z: -Math.cos(degrees * Math.PI / 180) } }), sight = createSight();
  const wide = sight.look(view);
  assert.ok(wide.tanX > view.tanX && wide.spare > 0, 'it looks a little past the edge');
  assert.equal(sight.look(turned(3)), null);
  assert.equal(sight.look({ ...view, eye: { x: 1, y: 1, z: 0 } }), null);
  assert.ok(sight.look(turned(8)));
  assert.ok(sight.look({ ...turned(8), eye: { x: 2, y: 1, z: 0 } }));
  assert.ok(sight.look({ ...turned(8), eye: { x: 2, y: 1, z: 0 }, tanX: 1.4 }), 'another picture size');
  sight.forget();
  assert.ok(sight.look({ ...turned(8), eye: { x: 2, y: 1, z: 0 }, tanX: 1.4 }));
});

test('every building can throw a shadow', () => {
  const outlines = buildingOutlines();
  assert.ok(outlines.length > BUILDINGS.length, `${outlines.length}`);
  for (const { ring, height } of outlines) {
    assert.ok(ring.length > 2 && height > 1);
    assert.ok(ring.every(({ x, z }) => Number.isFinite(x) && Number.isFinite(z)));
  }
});

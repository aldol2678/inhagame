import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { polygonOverlap } from '../src/polygon-collision.js';

// Parked cars: where they stand, and that they come and go with the look.
const { pc, app } = await nullApp();
const [{ CAR_COLOURS, CAR_KINDS, carSolids, footOf, kindOf, parkedCars, unpackCars }, { carMesh, carRows, createParkedCars }, { createLeafMaterial }, { viewOf }] = await Promise.all([
  'car-list', 'cars', 'trees', 'view-cull'
].map(name => import(`../src/anime-canal/${name}.js`)));
const { packCars } = await import('../scripts/anime-packing.mjs'), cars = parkedCars();

test('the cars stand where the script parks them', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [new URL('../scripts/bake-anime-cars.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }));
});

test('they are of the listed kinds and colours, and no two share a place', () => {
  assert.ok(cars.length > 700 && cars.filter(({ kind }) => kind === 'coach').length === 5, `${cars.length} cars`);
  assert.deepEqual(unpackCars(packCars(cars)), cars);
  for (const { name } of CAR_KINDS) assert.ok(cars.some(({ kind }) => kind === name), name);
  assert.ok(cars.every(({ colour }) => CAR_COLOURS.includes(colour)));
  const solids = carSolids();
  for (let i = 0; i < cars.length; i++) for (let k = i + 1; k < cars.length; k++) {
    if (Math.hypot(cars[i].x - cars[k].x, cars[i].z - cars[k].z) > 6.2) continue;
    for (const [a, b] of [[i, k], [k, i]]) assert.ok(footOf(cars[a]).every(({ x, z }) => !polygonOverlap(x, z, solids[b].polygon)), `cars ${i} and ${k}`);
  }
});

test('a body is as large as its kind says and lies on the slope below it', () => {
  for (const { shape, long, wide, high, name } of CAR_KINDS) for (const near of [true, false]) {
    if (name === 'small') continue;                       // a smaller version of another body
    const { positions, indices } = carMesh(shape, near), size = axis => { const all = positions.filter((_, i) => i % 3 === axis); return [Math.min(...all), Math.max(...all)]; };
    const [x, y, z] = [0, 1, 2].map(size);
    assert.ok(x[0] > -long / 2 - .1 && x[1] < long / 2 + .1 && z[0] > -wide / 2 - .12 && z[1] < wide / 2 + .12 && y[0] >= 0 && Math.abs(y[1] - high) < .03, `${name}: ${x} ${y} ${z}`);
    assert.ok(indices.length / 3 < (near ? 420 : 160) && Math.max(...indices) < positions.length / 3, `${name}: ${indices.length / 3} triangles`);
  }
  const hill = (x, z) => x * .1 - z * .05, some = cars.slice(0, 40), rows = carRows(some, hill);
  some.forEach((car, i) => {
    const row = rows.subarray(i * 16, i * 16 + 16), { long } = kindOf(car);
    for (const u of [-1, 1]) {
      const [x, y, z] = [0, 1, 2].map(k => row[k] * u + row[12 + k]), ground = hill(x, -z) - row[15];
      assert.ok(Math.abs(y - .02 - ground) < .01 * long, `car ${i}: ${y} on ${ground}`);
    }
    assert.ok(row[5] > .9 && Math.abs(row[0] * row[8] + row[1] * row[9] + row[2] * row[10]) < .03, `car ${i} stands upright`);
  });
});

test('they appear with the look, whole nearby and simpler far away, and leave nothing behind', () => {
  const before = app.root.children.length, material = createLeafMaterial('test-leaves'), eye = new pc.Entity('eye');
  eye.addComponent('camera', { fov: 62 });
  app.root.addChild(eye);
  const parked = createParkedCars({ app, material, cars }), root = app.root.findByName('AnimeCampusCars'), shown = () => root.children.reduce((sum, { enabled, render, name }) => enabled ? { ...sum, [name.split('_').at(-1)]: (sum[name.split('_').at(-1)] ?? 0) + render.meshInstances[0].instancingCount } : sum, {});
  assert.equal(parked.count, cars.length);
  assert.equal(root.enabled, false);
  eye.setPosition(20, 2, 60); eye.lookAt(0, 0, 0);
  parked.setPolicy({ treeFar: 40, lite: false });
  parked.setActive(true);
  parked.follow(viewOf(eye, 16 / 9));
  const { near, far } = shown();
  assert.ok(root.enabled && near > 0 && far > near, `${near} near, ${far} far`);
  eye.setPosition(20, 2, 600); eye.lookAt(20, 2, 900);
  parked.follow(viewOf(eye, 16 / 9));
  assert.deepEqual(shown(), {});
  parked.setActive(false);
  assert.equal(root.enabled, false);
  parked.destroy(); eye.destroy(); material.destroy();
  assert.equal(app.root.children.length, before);
});

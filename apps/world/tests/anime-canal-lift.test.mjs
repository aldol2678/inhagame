import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { nullApp } from './helpers/anime-canal-app.mjs';

const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ LAYERS, LIFT_GRID, liftedTransform, installLift, SPREAD }, { createLiftField, fillLeaves, unpackLift }, { cutTriangles }, { createLift, loadLiftField, ownLevel }, { LIFT_HOUSES }, { BUILDING_CHUNKS }] =
  await Promise.all([load('lift-shader'), load('lift-field'), load('lift-cut'), load('lift'), load('lift-data'), load('building-shader')]);
const { packLift } = await import('../scripts/anime-packing.mjs');
const { simplifyLift } = await import('../scripts/anime-lift-leaves.mjs');
const { along, joinEdges, sharesAt, straighten } = await import('../scripts/anime-lift-edges.mjs');
const { columns, rows, minX, minZ } = LIFT_GRID;

const hills = new Float32Array(columns * rows);
for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) hills[j * columns + i] = 3 + 2.5 * Math.sin((i + minX) / 23) * Math.cos((j + minZ) / 31);
const onPlateau = (i, j) => i >= 200 && i < 260 && j >= 150 && j < 200;
for (let j = 150; j < 200; j++) for (let i = 200; i < 260; i++) hills[j * columns + i] = 4;
const plan = simplifyLift(hills, k => onPlateau(k % columns, Math.floor(k / columns)) ? 0 : .06);
const field = createLiftField(unpackLift(packLift(plan.heights, plan.leaves)));
const sum = list => list.reduce((a, b) => a + b, 0);

test('the packed ground comes back whole, level where a house stands and without a step', () => {
  const back = unpackLift(packLift(plan.heights, plan.leaves));
  assert.deepEqual(back.leaves, plan.leaves);
  assert.ok(back.heights.every((h, k) => Math.abs(h - plan.heights[k]) < 1e-6));
  for (let j = 151; j < 199; j += 7) for (let i = 201; i < 259; i += 7) assert.equal(field.heightAt(i + minX + .4, j + minZ + .7), 4);
  for (let n = 0; n < 4000; n++) {
    const x = minX + (n * 7.3137) % (columns - 2), z = minZ + (n * 3.7719) % (rows - 2);
    assert.ok(Math.abs(field.heightAt(x, z) - field.heightAt(x + 1e-6, z + 1e-6)) < 1e-5, `${x}, ${z}`);
  }
  assert.deepEqual(fillLeaves(Float32Array.from(plan.heights), plan.leaves), plan.heights);
});

test('every piece of a cut surface lies on the ground and nothing is lost', () => {
  const cut = (points, indices) => {
    const data = Float32Array.from(points.flat()), places = new Float64Array(points.flatMap(p => [p[0], p[2]]));
    return cutTriangles({ streams: [{ name: 'p', data, size: 3 }], indices, places }, field);
  };
  const corners = ({ streams: [{ data }], indices }, t) => [0, 1, 2].map(k => [...data.slice(indices[t + k] * 3, indices[t + k] * 3 + 3)]);
  const area = piece => sum(Array.from({ length: piece.indices.length / 3 }, (_, n) => {
    const [a, b, c] = corners(piece, n * 3), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
    return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }));
  const strip = cut([[-100, .02, 10.3], [200, .02, 10.3], [200, .02, 14.1], [-100, .02, 14.1]], [0, 1, 2, 0, 2, 3]);
  assert.ok(Math.abs(area(strip) - 300 * 3.8) < .01, String(area(strip)));
  let worst = 0;
  for (let t = 0; t < strip.indices.length; t += 3) {
    const [a, b, c] = corners(strip, t), at = p => field.heightAt(p[0], p[2]);
    const middle = a.map((v, k) => (v + b[k] + c[k]) / 3);
    worst = Math.max(worst, Math.abs(at(middle) - (at(a) + at(b) + at(c)) / 3));
  }
  assert.ok(worst < 1e-4, String(worst));
  const wall = cut([[-50, 0, 3], [60, 0, 47], [60, 2, 47], [-50, 2, 3]], [0, 1, 2, 0, 2, 3]);
  assert.ok(Math.abs(area(wall) - Math.hypot(110, 44) * 2) < .01, 'walls keep their area too');
  // Points 200…259 are level, so everything between the first and the last of them is one face.
  assert.equal(cut([[10, 0, -40], [60, 0, -40], [60, 0, 5], [10, 0, 5]], [0, 1, 2, 0, 2, 3]), null, 'level ground needs no cut');
});

test('the shader line is worked into the pinned engine in both languages, and shadow maps stay flat', () => {
  for (const [language, engine] of [[pc.SHADERLANGUAGE_GLSL, pc.ShaderChunks.get(app.graphicsDevice, pc.SHADERLANGUAGE_GLSL)], [pc.SHADERLANGUAGE_WGSL, pc.ShaderChunks.get(app.graphicsDevice, pc.SHADERLANGUAGE_WGSL)]]) {
    const before = engine.get('transformVS'), after = liftedTransform(before, language);
    assert.ok(after, language);
    assert.equal(liftedTransform(after.replace(/matrix_viewProjection \* posW;/, 'matrix_viewProjection * other;'), language), null, 'an unknown engine is left alone');
    assert.match(after, /#if defined\(SHADOW_PASS\) \|\| defined\(AC_FLAT_STAGE\)\n\s*screenPos = (uniform\.)?matrix_viewProjection \* posW;\n#else/);
    // Houses are drawn by a shader of their own. Far away their floors and steps move up just as the ground beside them does, or one would look through between the two.
    const spread = text => [...text.matchAll(/clamp\([^;]*?, 0\.0, ([\d.]+)\) \* ([\d.]+)/g)].map(([, layers, by]) => [Number(layers), Number(by)]), house = Object.values(BUILDING_CHUNKS[language]).join('\n');
    assert.deepEqual([spread(after), spread(house)], [[[LAYERS, SPREAD]], [[LAYERS, SPREAD]]], language);
  }
});

test('the look raises the picture only, and gives every mesh back', () => {
  const real = loadLiftField(), parent = new pc.Entity('CampusBase'), camera = new pc.Entity('camera');
  app.root.addChild(parent); app.root.addChild(camera);
  camera.addComponent('camera', {});
  const piece = (name, [x, y, z], [w, h, d]) => {
    const entity = new pc.Entity(name), mesh = pc.Mesh.fromGeometry(app.graphicsDevice, new pc.BoxGeometry()), instance = new pc.MeshInstance(mesh, new pc.StandardMaterial());
    entity.addComponent('render', { type: 'asset', meshInstances: [instance] });
    entity.setLocalScale(w, h, d); entity.setLocalPosition(x, y, -z);
    parent.addChild(entity);
    return { entity, instance, mesh };
  };
  const road = piece('campus_roads', [60, 0, 5], [40, .02, 40]), house = piece('bldg_01_wall', [55, 2, 0], [30, 4, 12]), lamp = piece('lamp', [10, 2, -40], [.1, 4, .1]);
  assert.ok(installLift(app.graphicsDevice));
  const player = { x: 26, y: 1.15, z: -42 }, lift = createLift({ app, camera, field: real, getPlayerPosition: () => player });
  camera.setPosition(26, 3, 36);
  lift.add(parent);
  assert.equal(lift.fit(0), false, 'without time nothing is cut');
  while (!lift.fit(1));
  assert.equal(lift.status().waiting, 0);
  assert.notEqual(road.instance.mesh, road.mesh, 'a wide road is cut along the creases');
  assert.equal(lamp.instance.mesh, lamp.mesh, 'a thin post is not');
  // A house keeps its floor: drawn height = own height + ground, so the ground is taken out again.
  assert.equal(ownLevel(house.entity), LIFT_HOUSES.bldg_01);
  const points = [], normals = []; house.instance.mesh.getPositions(points); house.instance.mesh.getNormals(normals);
  let top = 0;
  for (let k = 0; k < points.length; k += 3) if (normals[k + 1] > .5) {
    top++;
    const x = points[k] * 30 + 55, z = points[k + 2] * -12, drawn = points[k + 1] * 4 + 2 + real.heightAt(x, z);
    assert.ok(Math.abs(drawn - 4 - LIFT_HOUSES.bldg_01) < 1e-3, `${x}, ${z}: ${drawn}`);
  }
  assert.ok(top > 4);
  lift.setGain(1); lift.follow(1);
  assert.equal(lift.raise(player.x, player.z), 0, 'the ground under the player stays where the game has it');
  assert.ok(Object.hasOwn(camera.camera, 'worldToScreen'));
  lift.rest();
  assert.equal(lift.raise(55, 40), 0);
  assert.equal(Object.hasOwn(camera.camera, 'worldToScreen'), false);
  for (const { instance, mesh } of [road, house, lamp]) assert.equal(instance.mesh, mesh);
  parent.destroy(); camera.destroy();
});

test('the blue rim of the canal lies level, and the kerbs beside it run straight', async () => {
  const lift = loadLiftField(), [{ CANAL_FRAME, fromCanal }, { CANAL_ROADS }, { along, beside }] = await Promise.all(['pool-frame', 'campus-ways', 'road-tools'].map(load));
  const height = ([x, z]) => lift.heightAt(x, z), { halfLength, halfWidth } = CANAL_FRAME, corner = (a, b) => { const { x, z } = fromCanal(a, b); return [x, z]; };
  for (const out of [-.15, 0, .15]) {               // the rim is .3 wide
    const ring = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => corner(a * (halfLength + out), b * (halfWidth + out)));
    ring.forEach((p, k) => {
      const side = along(p, ring[(k + 1) % 4]);
      for (let u = 0; u < side.length; u += .1) assert.ok(Math.abs(height(side.at(u)) + .6) < .004, `${out} at ${side.at(u)}`);
    });
  }
  for (const [road, side] of [[CANAL_ROADS.west, 1], [CANAL_ROADS.east, -1]]) {
    const kerb = beside(road, CANAL_ROADS.kerb * side);
    for (let k = 1; k < kerb.length; k++) {
      const line = along(kerb[k - 1], kerb[k]), values = Array.from({ length: Math.floor(line.length / .1) }, (_, n) => height(line.at(n * .1)));
      // Against the mean of the two units around it.
      for (let n = 10; n < values.length - 10; n++) assert.ok(Math.abs(values[n] - sum(values.slice(n - 10, n + 11)) / 21) < .02, `the kerb waves at ${line.at(n * .1)}`);
    }
  }
});

test('a kerb between level ground and a slope is evened out: little moves, and nothing that has to stay', () => {
  // A road runs across the squares of the grid; on its one side the ground is level, on the other it falls.
  const a = [-60.3, 12.2], b = [31.6, 48.9], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long], out = (x, z) => (x - a[0]) * n[0] + (z - a[1]) * n[1];
  const slope = new Float32Array(columns * rows).map((_, k) => 2 - .8 * Math.max(0, out(k % columns + minX, Math.floor(k / columns) + minZ))), before = slope.slice(), mid = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const kerb = joinEdges(Array.from({ length: 90 }, (_, k) => [...mid(k / 90), ...mid((k + 1) / 90)]).reverse()), fixed = mid(.5), planned = k => Math.hypot(k % columns + minX - fixed[0], Math.floor(k / columns) + minZ - fixed[1]) < 4;
  assert.equal(kerb.length, 1, 'the pieces are one line again');
  const heightAt = (from, [x, z]) => { const s = sharesAt(x, z); return from[s[0]] * s[1] + from[s[2]] * s[3] + from[s[4]] * s[5]; };
  /** How far the line leaves the straight one through three units of it, at worst. */
  const waves = (from, line) => { const places = along(line), h = places.map(place => heightAt(from, place)); let worst = 0; for (let k = 6; k < h.length - 6; k++) { if (Math.hypot(places[k][0] - fixed[0], places[k][1] - fixed[1]) < 9) continue; worst = Math.max(worst, Math.abs(h[k] - (h[k - 6] + h[k + 6]) / 2)); } return worst; };
  const once = waves(before, kerb[0]);
  assert.ok(once > .08, `it waved by ${once}`);
  const moved = straighten(slope, kerb, k => planned(k) ? Infinity : 1);
  assert.ok(waves(slope, kerb[0]) < once * .4, `it waves by ${waves(slope, kerb[0])} instead of ${once}`);
  assert.ok(Math.max(...moved.values()) < .3 && moved.size < long * 4, `${moved.size} points, ${Math.max(...moved.values())} at most`);
  slope.forEach((height, k) => {
    if (planned(k) || !moved.has(k)) assert.equal(height, before[k]);
    // The ground beside it goes along: nowhere a step that was not there.
    for (const next of [k + 1, k + columns]) if (next < slope.length) assert.ok(Math.abs(slope[next] - height) < Math.abs(before[next] - before[k]) + .16, `a step at ${k}`);
  });
});

test('the baked heights belong to today\'s campus layout', () => {
  const script = fileURLToPath(new URL('../scripts/bake-anime-lift.mjs', import.meta.url));
  execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' });
});

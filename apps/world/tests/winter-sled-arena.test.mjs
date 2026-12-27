import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { COURSE } from '../src/winter/course.js';

const me = { sid: 'a', x: 1, z: 8, vx: 2, vz: 9, checkpoint: 0, finishMs: null };
const leader = { sid: 'b', x: -1, z: 41, vx: 0, vz: 10, checkpoint: 2, finishMs: null };

async function setup(t) {
  const { app, pc } = await nullApp();
  const { createSledArena } = await import('../src/winter/sled-arena.js');
  const layers = [...app.scene.layers.layerList];
  const race = createSledArena({ app });
  t.after(() => { race.destroy(); app.destroy(); });
  const root = app.root.findByName('WinterSled');
  const get = name => root.findByName(name);
  return { app, pc, race, root, get, camera: get('WinterSledCamera'), layers };
}

test('sled camera sees both edges, the rider and next gate on desktop and after rotation', async t => {
  const { app, pc, race, root, camera } = await setup(t);
  const device = app.graphicsDevice;
  window.devicePixelRatio = 1;
  const y = root.getPosition().y;
  const rider = { ...me, z: 0, x: COURSE.halfWidth };
  for (const [width, height] of [[1280, 800], [390, 844], [844, 390]]) {
    device.resizeCanvas(width, height);
    Object.assign(device.clientRect, { width, height });
    camera.camera.aspectRatio = width / height;
    race.update({ phase: 'playing', players: [rider, leader] }, .016, 'a');
    camera.camera.onAppPrerender();
    const screen = (x, z) => camera.camera.worldToScreen(new pc.Vec3(x, y, -z));
    const left = screen(-COURSE.halfWidth, 0);
    const right = screen(COURSE.halfWidth, 0);
    const gate = screen(COURSE.gates[0].x, COURSE.gates[0].z);
    assert.ok(left.x > 0 && left.x < right.x && right.x < width);
    assert.ok(gate.y > height * .18 && gate.y < left.y && left.y < height * .78);
  }
});

test('tracking follows the local player or the leading connected sled and respects gate snapshots', async t => {
  const { race, camera, get } = await setup(t);
  const state = { phase: 'playing', players: [me, leader, { ...leader, sid: 'c', z: 62, offlineUntil: 990 }] };
  race.update(state, .016, 'a');
  const first = camera.getLocalPosition().z;
  for (const [index, gate] of COURSE.gates.entries()) {
    const flag = get('Gate' + index);
    assert.equal(flag.getLocalPosition().x, gate.x);
    assert.equal(flag.getLocalPosition().z, -gate.z);
    assert.ok(flag.enabled && !get('Gate' + index + 'Passed').enabled);
  }
  race.update(state, .016, 'watcher');
  assert.ok(Math.abs(first - camera.getLocalPosition().z - (leader.z - me.z)) < .001);
  assert.ok(get('Gate0Passed').enabled && get('Gate1Passed').enabled && get('Gate2').enabled);
});

test('ice changes skid geometry, snapshots interpolate, finishing clears spray and teardown frees meshes', async t => {
  const { app, race, get, root, layers } = await setup(t);
  const update = p => race.update({ phase: 'playing', players: [p] }, .016, 'a');
  update(me);
  const body = get('sled-a'), snow = get('trail-a');
  update({ ...me, z: 9 });
  assert.ok(body.getLocalPosition().z < -8 && body.getLocalPosition().z > -9);
  update({ ...me, z: COURSE.ice[0][0] });
  const skid = get('trail-a');
  assert.ok(skid.enabled && skid !== snow);
  assert.notEqual(body.getLocalEulerAngles().y, skid.getLocalEulerAngles().y);
  update({ ...me, z: COURSE.finish, finishMs: 9973 });
  assert.equal(get('trail-a').enabled, false);
  const meshes = root.children.filter(e => e.render).map(e => e.render.meshInstances[0].mesh);
  race.update({ phase: 'result', players: [] }, .016, 'a');
  assert.equal(get('sled-a'), null);
  race.destroy();
  assert.deepEqual(app.scene.layers.layerList, layers);
  for (const mesh of meshes) assert.equal(mesh.vertexBuffer, null);
});

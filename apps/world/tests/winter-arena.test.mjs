import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';

const state = {
  phase: 'playing', now: 1000,
  players: [{ sid: 'a', team: 'red', x: 3, z: 2 }, { sid: 'b', team: 'blue', x: -3, z: -2 }],
  shots: [{ id: 10, x: 1, y: 1.1, z: 3 }]
};

async function setup(t) {
  const { pc, app } = await nullApp();
  const { createArena } = await import('../src/winter/arena.js');
  const layers = [...app.scene.layers.layerList];
  const campus = new pc.Entity('CampusCamera', app);
  campus.addComponent('camera', { priority: 1 });
  app.root.addChild(campus);
  const arena = createArena({ app });
  t.after(() => { arena.destroy(); app.destroy(); });
  const root = app.root.findByName('WinterArena');
  return { app, pc, campus, layers, arena, root, camera: root.findByName('WinterArenaCamera').camera };
}

test('board, actors and shots use a private layer with no campus collision or camera changes', async t => {
  const { app, arena, root, campus, layers, camera } = await setup(t);
  arena.update(state, .016, 'a');
  assert.ok(camera.priority > campus.camera.priority);
  assert.equal(camera.layers.length, 1);
  assert.ok(!campus.camera.layers.includes(camera.layers[0]));
  const meshes = new Set();
  for (const entity of root.children.filter(e => e.render)) {
    assert.deepEqual(entity.render.layers, camera.layers);
    assert.ok(!entity.collision && !entity.rigidbody);
    assert.equal(entity.render.meshInstances.length, 1);
    const instance = entity.render.meshInstances[0];
    assert.equal(instance.material.getDefine('AC_FLAT_STAGE'), true);
    meshes.add(instance.mesh);
  }
  assert.equal(meshes.size, 4, 'one mesh each for board, red, blue and projectile');
  assert.ok(root.findByName('WinterCourt').render.meshInstances[0].mesh.primitive[0].count < 30000);
  arena.destroy();
  arena.update(state, .016, 'a');
  assert.deepEqual(app.scene.layers.layerList, layers);
  assert.equal(campus.camera.priority, 1);
  assert.ok(campus.enabled);
  assert.equal(app.root.findByName('WinterArena'), null);
  for (const mesh of meshes) assert.equal(mesh.vertexBuffer, null);
});

test('north is up and the entire play area fits between controls after each rotation', async t => {
  const { app, pc, arena, root, camera } = await setup(t);
  const device = app.graphicsDevice;
  window.devicePixelRatio = 1;
  for (const [width, height] of [[1280, 800], [390, 844], [844, 390]]) {
    device.resizeCanvas(width, height);
    Object.assign(device.clientRect, { width, height });
    camera.aspectRatio = width / height;
    arena.update(state, .016, 'a');
    const y = root.getPosition().y;
    const ne = camera.worldToScreen(new pc.Vec3(6.6, y + 1.8, -5));
    const sw = camera.worldToScreen(new pc.Vec3(-6.6, y, 5));
    assert.ok(sw.x > 0 && sw.x < ne.x && ne.x < width);
    assert.ok(ne.y >= height * .18 && ne.y < sw.y && sw.y <= height * .82);
  }
});

test('late join, interpolation, hit recovery, expired shots and departure follow server snapshots', async t => {
  const { arena, root } = await setup(t);
  arena.update(state, .016, 'a');
  const player = root.findByName('player-a');
  assert.equal(player.getLocalPosition().z, -2);
  assert.equal(root.findByName('shot-10').getLocalPosition().z, -3);
  const next = { ...state, shots: [], players: [{ ...state.players[0], x: 4, hitUntil: 1500 }] };
  arena.update(next, .016, 'a');
  assert.ok(player.getLocalPosition().x > 3 && player.getLocalPosition().x < 4);
  assert.ok(player.getLocalScale().y < 1);
  assert.equal(root.findByName('shot-10'), null);
  assert.equal(root.findByName('player-b'), null);
  arena.update({ ...next, phase: 'result', now: 1500 }, .016, 'a');
  assert.equal(player.getLocalPosition().x, 4);
  assert.equal(player.getLocalScale().y, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { PLAYER_ORIGIN_Y } from '../src/player-dimensions.js';

const local = { sid: 'self', x: 1, y: PLAYER_ORIGIN_Y + 1, z: 3, yaw: 90 };
const ball = { id: 1, kind: 'ball', x: 2, y: 1, z: 3, radius: .15, holder: 'self', mode: 'carry' };
const near = (value, target) => assert.ok(Math.abs(value - target) < .0001, value + ' ≈ ' + target);

async function setup(t) {
  const { app, pc } = await nullApp();
  const { createSnowModels } = await import('../src/winter/snow-models.js');
  const root = new pc.Entity('campus', app);
  root.setLocalPosition(10, 0, 0);
  app.root.addChild(root);
  const models = createSnowModels({ app, root });
  t.after(() => { models.destroy(); app.destroy(); });
  const group = root.findByName('WinterSnowObjects');
  return { root, group, ...models };
}

test('carry follows local heading, rolling grows and rotates, release restores the room position', async t => {
  const { group, update } = await setup(t);
  update([ball], .016, local);
  const entity = group.children[0];
  near(entity.getLocalPosition().x, 1.36);
  near(entity.getPosition().x, 11.36);
  near(entity.getLocalPosition().z, 3);
  assert.ok(entity.getLocalPosition().y > 1.4);
  const rolling = { ...ball, radius: .3, mode: 'roll' };
  update([rolling], .016, local);
  near(entity.getLocalPosition().y, 1.3);
  near(entity.getLocalScale().x, .3);
  const start = entity.getLocalRotation().clone();
  update([rolling], .016, { ...local, x: 1.3 });
  assert.ok(!entity.getLocalRotation().equals(start));
  update([{ ...rolling, holder: null, mode: null }], .016, local);
  near(entity.getLocalPosition().x, rolling.x);
  near(entity.getLocalPosition().y, rolling.y + rolling.radius);
});

test('late join snaps to room, remote movement interpolates and a removed id disappears', async t => {
  const { group, update } = await setup(t);
  const other = { ...ball, holder: 'other', mode: 'roll' };
  update([other], .016, local);
  const entity = group.children[0];
  near(entity.getLocalPosition().x, other.x);
  update([{ ...other, x: 3 }], .016, local);
  const x = entity.getLocalPosition().x;
  assert.ok(x > other.x && x < 3);
  update([], .016, local);
  assert.equal(group.children.length, 0);
});

test('one draw per creation, no colliders, shared meshes survive decoration and are freed on teardown', async t => {
  const { root, group, update, destroy } = await setup(t);
  const meshOf = entity => {
    assert.equal(entity.render.meshInstances.length, 1);
    assert.ok(!entity.collision && !entity.rigidbody);
    return entity.render.meshInstances[0].mesh;
  };
  update([ball, { ...ball, id: 2 }], .016, local);
  const shared = meshOf(group.children[0]);
  assert.equal(shared, meshOf(group.children[1]));
  const meshes = new Set([shared]);
  for (const style of [null, 'berry', 'pine', 'sky', 'berry']) {
    update([{ kind: 'snowman', id: 1, x: 0, y: 2, z: 0, radius: .42, style, yaw: 90 }], .016, local);
    assert.equal(group.children.length, 1);
    const entity = group.children[0];
    near(entity.getLocalPosition().y, 2);
    near(entity.getLocalEulerAngles().y, 90);
    const mesh = meshOf(entity);
    meshes.add(mesh);
    assert.ok(mesh.primitive[0].count < 3500 * 3);
    assert.ok(mesh.aabb.halfExtents.y > 1.45);
  }
  assert.equal(meshes.size, 5);
  update([], .016, local);
  for (const mesh of meshes) assert.ok(mesh.vertexBuffer);
  destroy();
  for (const mesh of meshes) assert.equal(mesh.vertexBuffer, null);
  update([ball], .016, local);
  assert.equal(root.children.length, 0);
});

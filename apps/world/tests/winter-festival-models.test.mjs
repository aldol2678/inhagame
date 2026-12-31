import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { CRYSTALS } from '../src/winter/festival.js';

const giant = { x: 1, y: 2, z: 3, count: 6, contributors: 2, yaw: 90 };
const crystal = (kind, id = kind) => ({ kind, id, x: 3, y: 1, z: -5 });
const meshOf = entity => {
  assert.ok(!entity.collision && !entity.rigidbody);
  assert.equal(entity.render.meshInstances.length, 1);
  return entity.render.meshInstances[0].mesh;
};

async function setup(t) {
  const { app, pc } = await nullApp();
  const { createFestivalModels } = await import('../src/winter/festival-models.js');
  const root = new pc.Entity('Campus', app);
  root.setLocalScale(1, 1, -1);
  app.root.addChild(root);
  const models = createFestivalModels({ app, root });
  t.after(() => { models.destroy(); app.destroy(); });
  return { app, root, get: name => root.findByName(name), ...models };
}

test('each contribution grows the shared snowman, and late arrivals see the final crown and lights', async t => {
  const { root, get, update } = await setup(t);
  let last = 0;
  for (let count = 1; count <= 6; count++) {
    update({ ...giant, count }, [], .016);
    const body = get('winter-snowman-festival');
    assert.ok(body.getLocalScale().y > last);
    last = body.getLocalScale().y;
    assert.equal(body.getPosition().z, -3);
    assert.equal(body.getLocalPosition().y, 2);
    assert.equal(Boolean(get('FestivalCelebration')), count === 6);
  }
  const final = meshOf(get('winter-snowman-festival'));
  assert.ok(final.aabb.halfExtents.y > 1.68);
  const halo = get('FestivalCelebration');
  const start = halo.getLocalRotation().clone();
  update(giant, [], .2);
  assert.ok(!halo.getLocalRotation().equals(start));
  update(null, [], .016);
  assert.equal(get('winter-snowman-festival'), null);
  assert.equal(get('FestivalCelebration'), null);
  update(giant, [], .016);
  assert.equal(meshOf(get('winter-snowman-festival')), final);
  assert.ok(get('FestivalStarburst'));
  update(giant, [], 2.5);
  assert.equal(get('FestivalStarburst'), null);
  assert.equal(root.findByName('WinterFestival').children.length, 1);
});

test('six floating crystals turn, reuse geometry and disappear with the room snapshot', async t => {
  const { root, get, update, destroy } = await setup(t);
  const meshes = new Set();
  for (let kind = 0; kind < CRYSTALS.length; kind++) {
    const drops = [crystal(kind, 0), crystal(kind, 1), crystal(kind, 2)];
    update(null, drops, .016);
    const entity = get('winter-crystal-0');
    const mesh = meshOf(entity);
    meshes.add(mesh);
    assert.equal(mesh, meshOf(get('winter-crystal-1')));
    assert.equal(entity.getPosition().z, 5);
    assert.ok(entity.getLocalPosition().y > 1.5);
    assert.ok(mesh.primitive[0].count < 1600 * 3);
    const start = entity.getLocalRotation().clone();
    update(null, drops.slice(0, 1), .1);
    assert.ok(!entity.getLocalRotation().equals(start));
    assert.equal(get('winter-crystal-2'), null);
  }
  assert.equal(meshes.size, 6);
  update(null, [], .016);
  assert.equal(get('winter-crystal-0'), null);
  destroy();
  update(giant, [crystal(0)], .016);
  assert.equal(root.children.length, 0);
  for (const mesh of meshes) assert.equal(mesh.vertexBuffer, null);
});

test('the earned aurora decoration looks the same for the maker and another player', async t => {
  const { app, root, get } = await setup(t);
  const { createSnowModels } = await import('../src/winter/snow-models.js');
  const models = createSnowModels({ app, root });
  const body = { id: 1, kind: 'snowman', x: 1, y: 0, z: 2, radius: .3, style: 'aurora' };
  models.update([body], .016, { sid: 'maker' });
  const mesh = meshOf(get('winter-snowman-1'));
  models.update([body], .016, { sid: 'observer' });
  assert.equal(meshOf(get('winter-snowman-1')), mesh);
  models.update([{ ...body, style: null }], .016, { sid: 'observer' });
  assert.ok(mesh.aabb.halfExtents.y > meshOf(get('winter-snowman-1')).aabb.halfExtents.y);
  models.destroy();
  assert.equal(mesh.vertexBuffer, null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';

// The campus beneath the new look, without the old houses and trees that the look draws itself, and how it becomes whole again.
const { pc, app } = await nullApp();
const [{ BORROWED_PARTS, EVERY_PART, REDRAWN_PARTS }, { CampusChunkRenderer }, { RenderChunkRegistry }, { FacilityMeshBatch }, { isOldPlant }, { createAnimeBuildings }, { collectGround }, { loadLiftField }] = await Promise.all([
  import('../src/campus-parts.js'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js'), import('../src/facility-mesh-batch.js'), import('../src/anime-canal/old-plants.js'),
  import('../src/anime-canal/buildings.js'), import('../src/anime-canal/ground-tiles.js'), import('../src/anime-canal/lift.js')]);

/** A campus of its own with everything built that a walk through all of it builds. */
function walkedCampus(options) {
  const frame = new pc.Entity('CampusCoordinateFrame'), registry = new RenderChunkRegistry();
  frame.setLocalScale(1, 1, -1);
  app.root.addChild(frame);
  const renderer = new CampusChunkRenderer(app, frame, registry, options), handles = registry.chunks.map(chunk => renderer.create(chunk));
  for (const handle of handles) renderer.setState(handle, 'ACTIVE');
  return { frame, renderer, handles, parts: () => [renderer.base, ...handles.flatMap(({ near, detail }) => [near, detail])].flatMap(drawnParts) };
}
/** What is drawn of one layer: where each part hangs, and its exact shape, paint and place. What was added later hangs in a bough of its own. */
function drawnParts(layer) {
  const list = [];
  layer.forEach(entity => {
    if (!entity.render) return;
    const path = [];
    for (let at = entity; at !== layer.parent; at = at.parent) if (!at.name.endsWith('_REST')) path.unshift(at.name);
    for (const { mesh, material } of entity.render.meshInstances) {
      const shape = createHash('sha256');
      for (const buffer of [mesh.vertexBuffer, mesh.indexBuffer[0]]) shape.update(new Uint8Array(buffer.lock()));
      list.push({ entity, path: path.join('/'), is: [path.join('/'), shape.digest('hex'), material.name, material.depthBias, material.opacityDither, entity.render.castShadows, [...entity.getWorldTransform().data].map(v => v.toFixed(6))].join(' ') });
    }
  });
  return list;
}
const full = walkedCampus({}), lean = walkedCampus({ redrawn: true }), all = full.parts(), some = lean.parts(), kept = new Set(some.map(({ is }) => is)), leftOut = all.filter(({ is }) => !kept.has(is));
const whole = all.map(({ is }) => is).sort();

test('beneath the new look the campus is built without what the look draws itself, and with everything else', () => {
  const buildings = createAnimeBuildings({ app, heightAt: loadLiftField().heightAt }), drawnAnew = ({ entity }) => isOldPlant(entity.name) || buildings.replaces(entity);
  assert.deepEqual(all.filter(({ is }) => kept.has(is)).map(({ is }) => is), some.map(({ is }) => is), 'the same parts in the same order');
  assert.deepEqual(leftOut.filter(part => !drawnAnew(part)).map(({ path }) => path), [], 'nobody draws these');
  // A few faces of the old quarter and the courts are hidden as well, but the look reads its own ground from them.
  const today = collectGround(full.renderer.base), ground = new Set(today.pieces.map(({ node }) => node.name));
  assert.deepEqual(some.filter(part => drawnAnew(part) && !ground.has(part.entity.name)).map(({ path }) => path), [], 'these are built for nothing');
  const { faces, paints, pieces, hedges } = collectGround(lean.renderer.base);
  assert.deepEqual([paints, pieces.map(({ node }) => node.name), hedges.length], [today.paints, today.pieces.map(({ node }) => node.name), today.hedges.length]);
  for (const list of ['corners', 'tags', 'normals']) assert.ok(Buffer.from(faces[list].buffer).equals(Buffer.from(today.faces[list].buffer)), `the ground's ${list}`);
  assert.ok(leftOut.length > 700 && some.length < 320, `${leftOut.length} of ${all.length} left out`);
  buildings.destroy();
});

test('every part on the list stands in one zone and is really left out there', () => {
  assert.deepEqual(Object.keys(REDRAWN_PARTS), ['center', 'north', 'east', 'west']);
  const names = Object.values(REDRAWN_PARTS).flatMap(Object.keys);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) {
    assert.ok(leftOut.some(({ path }) => path.split('/').some(step => step === name || step.startsWith(`${name}_`))), `${name} is no part of the campus`);
    assert.ok(EVERY_PART.has(name) && BORROWED_PARTS.rest.has(name), name);
  }
  assert.ok(!BORROWED_PARTS.has('bldg_01') && BORROWED_PARTS.has('campus_roads') && !BORROWED_PARTS.rest.has('campus_roads') && BORROWED_PARTS.has('back_furniture'));
});

test('a batch keeps the colours it was asked for, whatever shape they come in', () => {
  const draw = batch => { for (const colour of ['#111111', '#222222']) { batch.triangle(colour, [0, 0, 0], [0, 0, 1], [1, 0, 0]); batch.quad(colour, [0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]); batch.box(colour, [0, 1, 0], [1, 1, 1], 30); batch.tube(colour, [0, 0, 0], [0, 2, 0], .1); batch.crown(colour, [0, 3, 0], [1, 1, 1]); } return batch.groups; };
  const both = draw(new FacilityMeshBatch()), one = draw(new FacilityMeshBatch(colour => colour === '#222222'));
  assert.deepEqual([[...both.keys()], [...one.keys()]], [['#111111', '#222222'], ['#222222']]);
  assert.deepEqual(one.get('#222222'), both.get('#222222'));
});

test('a visit without the new look has the whole campus of before, also when it was half way there', () => {
  assert.equal(full.renderer.lean, false);
  const late = walkedCampus({ redrawn: true }), { renderer, handles, frame } = late, fade = () => [...new Set([...renderer.fades.values()].flatMap(({ materials }) => materials.map(({ alphaDither }) => alphaDither)))];
  assert.ok(renderer.lean);
  renderer.update(.1);                                     // the layers are fading in
  const gone = handles.pop(), left = gone.chunk.id;
  renderer.destroy(gone);
  // The look has raised the ground people walk on; the campus of before stands on its own.
  setRaisedGround(() => 4);
  try { assert.equal(roadviewGroundHeight(0, -98), 4); renderer.complete(); } finally { setRaisedGround(); }
  assert.equal(renderer.lean, false);
  const count = () => { let many = 0; frame.forEach(() => many++); return many; }, now = count();
  assert.deepEqual(late.parts().map(({ is }) => is).sort(), whole.filter(is => !is.startsWith(`${left}_`)));
  assert.deepEqual(fade(), [.4], 'and fades in with what was there');
  assert.deepEqual([renderer.getMetrics().entitiesCreated - renderer.getMetrics().entitiesDestroyed, renderer.complete(), count()], [now - 1, undefined, now], 'once only');
  for (let i = 0; i < 4; i++) renderer.update(.1);
  assert.deepEqual(fade(), [1]);
  // Whatever comes near later is whole from the start, and what goes takes everything along.
  const again = renderer.create(gone.chunk);
  renderer.setState(again, 'ACTIVE');
  assert.deepEqual([again.near, again.detail].flatMap(drawnParts).map(({ is }) => is).sort(), whole.filter(is => is.startsWith(`${left}_`)));
  for (const handle of [...handles, again]) renderer.destroy(handle);
  assert.deepEqual([renderer.fades.size, renderer.handles.size], [0, 0]);
});

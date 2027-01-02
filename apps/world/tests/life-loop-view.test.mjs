import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIFE_ITEM, LIFE_PROJECT } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_NODES, LIFE_NODE_KIND, LIFE_PROJECT_BOARD, LIFE_WORKBENCH, LIFE_YARD } from '../src/life-loop/life-loop-places.js';
import { axe, ironShard, logPile, oreVein, pickaxe, remnants, woodChip } from '../src/life-loop/harvest-shapes.js';
import * as shapes from '../src/life-loop/life-loop-shapes.js';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { lifeLoopPage } from './helpers/life-loop-page.mjs';
import { existsSync } from 'node:fs';

const { pc, app } = await nullApp();
const [{ blockGeometry, blockEntity, blockMaterial }, { createLifeLoopWorldView, modelShares }, { createCraftedPreview, createPreviewStage }, { createHarvestTool, gatherPose }] = await Promise.all([
  import('../src/life-loop/block-mesh.js'), import('../src/life-loop/life-loop-world-view.js'), import('../src/life-loop/crafted-preview.js'), import('../src/life-loop/harvest-tool.js')
]);
const project = (stage, received = {}, finishedAt = null) => ({ stage, received, contributed: 0, finishedAt });
const PARTS = Object.freeze({
  logPile: logPile(), oreVein: oreVein(), axe: axe(), pickaxe: pickaxe(), wood: woodChip(), iron: ironShard(),
  splinters: remnants(woodChip), rubble: remnants(ironShard), deskFrame: shapes.madeItem(LIFE_ITEM.FRAME),
  tuft: shapes.fiberTuft(0), stubble: shapes.fiberStubble(0), pile: shapes.leafPile(0), rest: shapes.leafRest(0), bitLeaf: shapes.harvestBit(true), bitFibre: shapes.harvestBit(false), marker: shapes.readyMarker(),
  bench: shapes.workbench(), board: shapes.projectBoard(), frame: shapes.dormFrame(), shell: shapes.dormShell(), panel: shapes.loungePanel(0), finished: shapes.dormFinished(), sign: shapes.yardSign(), basketLeaf: shapes.basket(true), basketFibre: shapes.basket(false),
  cushion: shapes.madeItem(LIFE_ITEM.CUSHION), cloth: shapes.madeItem(LIFE_ITEM.FABRIC), dye: shapes.madeItem(LIFE_ITEM.DYE)
});
function yard({ still = false } = {}) {
  const campusRoot = new pc.Entity('campus', app);
  campusRoot.setLocalScale(1, 1, -1); app.root.addChild(campusRoot);
  return { campusRoot, view: createLifeLoopWorldView({ app, campusRoot, groundAt: (x, z) => (x + z) / 100, reducedMotion: () => still }) };
}
const near = { x: LIFE_YARD.center.x, z: LIFE_YARD.center.z };
const meshesOf = root => root.find(entity => entity.render).flatMap(entity => entity.render.meshInstances.map(instance => ({ entity, instance })));

test('every shape is a sound mesh: finite, facing outwards, small', () => {
  for (const [name, parts] of Object.entries(PARTS)) {
    const { positions, normals, colors, indices } = blockGeometry(parts), corners = positions.length / 3;
    assert.ok(corners > 0 && corners < 65_536 && normals.length === positions.length && colors.length === corners * 4 && indices.length % 3 === 0, name);
    assert.ok([...positions, ...normals].every(Number.isFinite), name);
    assert.ok(Math.max(...indices) < corners, name);
    for (let i = 0; i < normals.length; i += 3) assert.ok(Math.abs(Math.hypot(normals[i], normals[i + 1], normals[i + 2]) - 1) < 1e-3, name);
    // Each triangle turns the way its corners' normals point, so that nothing is seen from its back.
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(axis => positions[indices[i + k] * 3 + axis])), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], n = [0, 1, 2].map(axis => normals[indices[i] * 3 + axis]);
      assert.ok(cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] > -1e-7, `${name} ${i}`);
    }
    assert.ok(indices.length / 3 < 1200, `${name}: ${indices.length / 3} triangles`);
  }
});

test('the crafted cushion has the size of the one the shop sells and lies on its foot', () => {
  const { positions } = blockGeometry(PARTS.cushion), axis = k => { const all = positions.filter((_, i) => i % 3 === k); return [Math.min(...all), Math.max(...all)]; };
  const [[x1, x2], [y1, y2], [z1, z2]] = [axis(0), axis(1), axis(2)];
  assert.ok(Math.abs(x2 - x1 - .45) < .02 && Math.abs(z2 - z1 - .4) < .02 && y1 > -.01 && y2 < .17, `${x1} ${x2} ${y1} ${y2} ${z1} ${z2}`);
});

test('the yard stands on the ground, costs little and is only there when somebody is near', () => {
  const { campusRoot, view } = yard();
  for (const { nodeId } of LIFE_NODES) view.setGrowth(nodeId, 1);
  view.setProject(project(3, { ...LIFE_PROJECT.start.received }));
  assert.equal(view.update(.016, near), true);
  for (const node of LIFE_NODES) {
    const at = campusRoot.findByName(`Life_Node_${node.nodeId.split('.').pop()}`).getLocalPosition();
    for (const [got, wanted] of [[at.x, node.position.x], [at.y, (node.position.x + node.position.z) / 100], [at.z, node.position.z]]) assert.ok(Math.abs(got - wanted) < 1e-4);
  }
  const shown = meshesOf(view.root).filter(({ entity }) => entity.enabled), triangles = shown.reduce((sum, { instance }) => sum + instance.mesh.primitive[0].count / 3, 0);
  // One mesh for each plant, its marker, the bench, the board, the sign and the model in it.
  assert.ok(shown.length <= 35, `${shown.length} draw calls`);
  assert.ok(triangles < 9000, `${triangles} triangles`);
  assert.equal(new Set(shown.map(({ instance }) => instance.material)).size, 2, 'two materials in all');
  assert.equal(view.update(.016, { x: 0, z: 400 }), false);
  assert.equal(view.counts().visible, false);
  view.dispose(); campusRoot.destroy();
});

test('only the overlapping log or ore fades, without moving the pile or tinting the rest of the yard', t => {
  const { campusRoot, view } = yard();
  for (const node of LIFE_NODES) view.setGrowth(node.nodeId, 1);
  const full = node => view.root.findByName('Life_Node_' + node.nodeId.split('.').pop()).findByName('full').render.meshInstances[0];
  const opaque = full(LIFE_NODES[0]).material;
  let faded;
  for (const node of LIFE_NODES.filter(({ kind }) => kind === LIFE_NODE_KIND.LOG || kind === LIFE_NODE_KIND.ORE)) {
    const anchor = view.anchor(node.nodeId), pile = full(node);
    const approach = distance => view.update(.016, { x: node.position.x + distance, z: node.position.z });
    approach(.66);
    assert.ok(pile.material === opaque);
    approach(.55);
    const edge = pile.material.opacity;
    approach(.4);
    const middle = pile.material.opacity;
    approach(0);
    faded ??= pile.material;
    assert.ok(pile.material === faded && faded.blendType === pc.BLEND_NORMAL);
    assert.ok(0 < faded.opacity && faded.opacity < middle && middle < edge && edge < 1);
    assert.ok(LIFE_NODES.every(other => other === node || full(other).material === opaque));
    assert.equal(opaque.opacity, 1);
    assert.deepEqual(view.anchor(node.nodeId), anchor);
    approach(.4);
    assert.equal(pile.material.opacity, middle, 'same fade on the way out');
    approach(.66);
    assert.ok(pile.material === opaque);
    approach(0);
    view.update(.016, { x: 0, z: 400 });
    assert.ok(pile.material === opaque, 'leaving the yard restores the original material');
  }
  const destroy = t.mock.method(faded, 'destroy');
  view.dispose(); campusRoot.destroy();
  assert.equal(destroy.mock.callCount(), 1);
});

test('a harvested plant goes to its rest, grows back and only then shows its mark', () => {
  const { campusRoot, view } = yard({ still: true }), [node] = LIFE_NODES, plant = campusRoot.findByName(`Life_Node_${node.nodeId.split('.').pop()}`), part = name => plant.findByName(name);
  view.setGrowth(node.nodeId, 1); view.update(.016, node.position);
  assert.deepEqual([part('full').enabled, part('rest').enabled, part('marker').enabled], [true, false, true]);
  view.setGrowth(node.nodeId, 0); view.update(.016, node.position);
  assert.deepEqual([part('full').enabled, part('rest').enabled, part('marker').enabled], [false, true, false]);
  view.setGrowth(node.nodeId, .5); view.update(.016, node.position);
  assert.deepEqual([part('full').enabled, part('rest').enabled, part('marker').enabled], [true, true, false]);
  assert.ok(part('full').getLocalScale().x < .5, 'visibly smaller until it is ready');
  view.setGrowth(node.nodeId, 1); view.update(.016, node.position);
  assert.deepEqual([part('full').getLocalScale().x, part('marker').enabled], [1, true]);
  view.update(.016, { x: node.position.x - 20, z: node.position.z });
  assert.equal(part('marker').enabled, false, 'marks are for the plants around, not for the whole yard');
  view.dispose(); campusRoot.destroy();
});

test('the model of the build follows the ledger, stage by stage', () => {
  assert.deepEqual(modelShares(project(1)), { frame: 0, shell: 0, lounge: 0, finished: false });
  assert.deepEqual(modelShares(project(2, { [LIFE_ITEM.TIMBER]: 18, [LIFE_ITEM.HARDWARE]: 18 })), { frame: 1, shell: .5, lounge: 0, finished: false }, 'as far as the scarcest material allows');
  const last = modelShares(project(3, { ...LIFE_PROJECT.start.received }));
  assert.ok(last.frame === 1 && last.shell === 1 && last.lounge > .6 && last.lounge < .7);
  assert.deepEqual(modelShares(project(3, {}, 5)), { frame: 1, shell: 1, lounge: 1, finished: true });
  const { campusRoot, view } = yard(), lit = () => Array.from({ length: shapes.LOUNGE_PANELS }, (_, i) => campusRoot.findByName(`model-lounge-${i}`)).filter(panel => panel.enabled).length;
  const seen = [8, 9, 10, 11, 12].map(fabric => { view.setProject(project(3, { [LIFE_ITEM.TIMBER]: 24, [LIFE_ITEM.FABRIC]: fabric })); return lit(); });
  assert.deepEqual(seen, [4, 4, 5, 5, 6]);
  view.setProject(project(3, {}, 5));
  assert.equal(campusRoot.findByName('model-finished').enabled, true);
  view.dispose(); campusRoot.destroy();
});

test('what flies and what was made goes away again', () => {
  const { campusRoot, view } = yard(), [node] = LIFE_NODES, visible = () => meshesOf(view.root).filter(({ entity }) => entity.enabled && /^(bit|made)/.test(entity.name)).length;
  view.update(.016, near);
  assert.equal(visible(), 0);
  view.flyBits(node.nodeId, { x: 0, y: 0, z: 0 }); view.showMade(LIFE_ITEM.CUSHION); view.update(.3, near);
  assert.ok(visible() > 1);
  view.showMade(LIFE_ITEM.FABRIC); view.update(.1, near);
  assert.equal(view.root.find(entity => entity.name === 'made').length, 1, 'one at a time');
  for (let t = 0; t < 7; t += .1) view.update(.1, near);
  assert.equal(visible(), 0);
  view.dispose(); campusRoot.destroy();
  const calm = yard({ still: true });
  calm.view.flyBits(node.nodeId, { x: 0, y: 0, z: 0 }); calm.view.update(.3, near);
  assert.equal(meshesOf(calm.view.root).filter(({ entity }) => entity.enabled && entity.name.startsWith('bit')).length, 0, 'nothing flies for somebody who asked for less motion');
  calm.view.dispose(); calm.campusRoot.destroy();
});

test('nothing of the yard is left behind', () => {
  const before = app.root.find(() => true).length, { campusRoot, view } = yard(), meshes = meshesOf(view.root).map(({ instance }) => instance.mesh);
  assert.equal(view.anchor('gathering.practice_yard.nothing'), null);
  assert.ok(view.anchor(LIFE_NODES[0].nodeId).z > 0, 'the campus is mirrored: labels need the place in the engine’s own world');
  assert.ok(view.anchorOf(LIFE_WORKBENCH, 1.5).y > view.anchorOf(LIFE_PROJECT_BOARD, 0).y);
  view.dispose(); campusRoot.destroy();
  assert.equal(app.root.find(() => true).length, before);
  assert.ok(meshes.every(mesh => !mesh.vertexBuffer), 'the buffers are given back');
});

test('the basket is in hand only while gathering, and the body moves with it', () => {
  const body = new pc.Entity('body', app), anchor = new pc.Entity('anchor', app);
  app.root.addChild(body); body.addChild(anchor);
  const tool = createHarvestTool({ app, character: { getEquipmentAnchor: slot => slot === 'ACCESSORY' ? anchor : null } }), baskets = () => body.find(entity => entity.name === 'Life_Gathering_Basket').length;
  tool.hide();
  assert.deepEqual([tool.shown, baskets()], [false, 0]);
  assert.equal(tool.show(LIFE_NODE_KIND.LEAF), true); tool.show(LIFE_NODE_KIND.FIBER);
  assert.deepEqual([tool.shown, baskets()], [true, 1]);
  const poses = Array.from({ length: 40 }, () => tool.update(.05));
  assert.ok(new Set(poses.map(({ bodyPitch }) => bodyPitch.toFixed(2))).size > 5, 'it dips again and again');
  assert.ok(poses.flatMap(pose => Object.values(pose).flat()).every(Number.isFinite));
  assert.deepEqual(Object.values(gatherPose(0)).flat().map(value => Math.abs(value)), Object.values(gatherPose(0)).flat().map(() => 0), 'it starts from the standing pose');
  assert.deepEqual(gatherPose(.4, { still: true }), gatherPose(3, { still: true }), 'less motion: one held pose');
  tool.hide();
  assert.deepEqual([tool.shown, baskets()], [false, 0]);
  const bare = createHarvestTool({ app, character: {} });
  assert.equal(bare.show(LIFE_NODE_KIND.LEAF), false, 'a body without that anchor simply gathers without a basket');
  assert.ok(Number.isFinite(bare.update(.05).bodyPitch));
  tool.dispose(); bare.dispose(); body.destroy();
});

test('the preview falls back to an icon and never stays open behind a closed workbench', async t => {
  t.mock.method(console, 'warn', () => {});
  const page = lifeLoopPage(), shown = [], stage = { show: id => shown.push(id), turn: degrees => shown.push(degrees), hold: value => shown.push(value), dispose: () => shown.push('gone') };
  const broken = createCraftedPreview({ doc: page.doc, load: async () => { throw new Error('no WebGL2'); } });
  assert.equal(await broken.open(LIFE_ITEM.CUSHION), false);
  assert.deepEqual([broken.live, broken.element.dataset.state, broken.element.getAttribute('aria-label')], [false, 'icon', '직물 쿠션 미리보기']);
  const preview = createCraftedPreview({ doc: page.doc, load: async () => stage });
  assert.equal(await preview.open(LIFE_ITEM.CUSHION), true);
  const canvas = preview.element.querySelector('canvas');
  page.send('pointerdown', canvas, { clientX: 10, pointerId: 1 }); page.send('pointermove', canvas, { clientX: 20 }); page.send('pointerup', canvas); page.send('pointermove', canvas, { clientX: 90 });
  assert.deepEqual(shown, [LIFE_ITEM.CUSHION, true, 8, false], 'it turns under the finger, and only while it is down');
  preview.close();
  assert.deepEqual([shown.at(-1), preview.live, preview.element.querySelector('canvas')], ['gone', false, null]);
  let ready; const slow = createCraftedPreview({ doc: page.doc, load: () => new Promise(resolve => { ready = resolve; }) }), opening = slow.open(LIFE_ITEM.CUSHION);
  slow.close(); ready(stage);
  assert.deepEqual([await opening, slow.live, shown.at(-1)], [false, false, 'gone'], 'closed before it was ready');
});

test('the turning picture draws itself and leaves the engine to the World', async t => {
  // Code that builds something between two frames, such as the character of a newcomer, takes the engine's current app.
  // Only yes or no is compared here: a message with two whole apps in it would use up all memory.
  const isWorlds = () => pc.Application.getApplication() === app, asked = new Map(), drawn = [];
  let id = 0;
  const before = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame];
  globalThis.requestAnimationFrame = callback => { asked.set(++id, callback); return id; };
  globalThis.cancelAnimationFrame = given => asked.delete(given);
  t.after(() => { [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = before; });
  const worldFrame = () => { app.autoRender = false; app.tick(16); asked.delete(app.frameRequestId); app.autoRender = true; };
  const frame = at => { const [[given, callback]] = asked; asked.delete(given); callback(at); };

  const stage = await createPreviewStage(lifeLoopPage().doc.createElement('canvas'), () => false, async canvas => {
    const device = new pc.NullGraphicsDevice(canvas), draw = device.frameEnd;
    device.frameEnd = function () { drawn.push(1); return draw.call(this); };
    return device;
  });
  stage.show(LIFE_ITEM.CUSHION);
  assert.equal(isWorlds(), false, 'making an app takes the engine over, until the next frame of the World');
  worldFrame();
  assert.equal(isWorlds(), true);
  for (const at of [20, 40, 60]) { frame(at); assert.equal(isWorlds(), true, 'its own frames leave it alone'); }
  assert.equal(drawn.length, 3);
  stage.dispose();
  assert.deepEqual([asked.size, isWorlds()], [0, true], 'nothing is left of it');
});

test('a block entity owns its mesh and shares its material', () => {
  const material = blockMaterial('test'), entity = blockEntity({ app, name: 'one', parts: PARTS.sign, material });
  assert.equal(entity.render.meshInstances.length, 1);
  assert.equal(entity.render.meshInstances[0].material, material);
  entity.destroy(); material.destroy();
  assert.ok(LIFE_NODES.every(({ kind }) => Object.values(LIFE_NODE_KIND).includes(kind)));
});

test('wood and ore have their own tools, strokes, rest states and gain effects', () => {
  const { view, campusRoot } = yard(), parent = new pc.Entity('body', app);
  app.root.addChild(parent);
  let still = false;
  const tool = createHarvestTool({ app, character: { getEquipmentAnchor: () => ({ parent }) }, reducedMotion: () => still });
  for (const [kind, name] of [[LIFE_NODE_KIND.LOG, 'Life_Logging_Axe'], [LIFE_NODE_KIND.ORE, 'Life_Mining_Pickaxe']]) {
    const node = LIFE_NODES.find(node => node.kind === kind);
    const pile = view.root.findByName('Life_Node_' + node.nodeId.split('.').pop()), part = name => pile.findByName(name);
    view.setGrowth(node.nodeId, 1); view.update(.016, node.position);
    assert.ok(part('marker').enabled && part('full').enabled);
    assert.ok(tool.show(kind));
    const item = parent.findByName(name);
    still = false;
    const poses = Array.from({ length: 15 }, () => [tool.update(.05).bodyPitch, item.getLocalPosition().y]);
    for (const i of [0, 1]) assert.ok(new Set(poses.map(row => row[i].toFixed(3))).size > 5);
    still = true;
    assert.deepEqual(tool.update(.05), tool.update(.2));
    tool.hide();
    assert.equal(parent.findByName(name), null);
    view.setGrowth(node.nodeId, 0); view.flyBits(node.nodeId, { ...node.position, y: 0 }); view.update(.3, node.position);
    assert.ok(!part('marker').enabled && !part('full').enabled && part('rest').enabled);
    const bits = () => view.root.find(entity => entity.name.startsWith('bit-') && entity.enabled);
    assert.equal(bits().length, 4);
    assert.ok(bits().every(entity => entity.name.includes(kind)));
    view.setGrowth(node.nodeId, 1); view.update(.6, node.position);
    assert.ok(part('full').enabled && part('marker').enabled && !part('rest').enabled);
    assert.equal(bits().length, 0);
  }
  tool.dispose(); parent.destroy(); view.dispose(); campusRoot.destroy();
});

test('the senior stands at the gate, calls while something waits, and is there even when the model is not', async t => {
  t.mock.method(console, 'warn', () => {});
  const { createLifeSenior } = await import('../src/life-loop/life-senior.js'), { LIFE_SENIOR } = await import('../src/life-loop/life-loop-places.js');
  const campusRoot = new pc.Entity('campus', app), asked = [];
  app.root.addChild(campusRoot);
  const senior = createLifeSenior({ app, campusRoot, groundAt: () => .25, load: async url => { asked.push(url); throw new Error('gone'); } }), { x, z } = LIFE_SENIOR.position;
  senior.update(.1, { x: x + 70, z }, { calls: true });
  assert.deepEqual([asked.length, senior.status().shown], [0, false], 'nothing is loaded from afar');
  senior.update(.1, { x: x + 20, z }, { calls: true });
  await new Promise(resolve => setTimeout(resolve));
  senior.update(.1, { x: x + 20, z }, { calls: true });
  assert.deepEqual([asked.length, senior.status().state, senior.status().marked], [1, 'PLAIN', true]);
  assert.match(asked[0], /\/assets\/npcs\/inkyung-daily-v031\/phone-walk\.glb$/);
  for (let k = 0; k < 20; k++) senior.update(.1, { x: x + 2, z }, { calls: true, talking: true });
  assert.deepEqual([Math.round(((senior.status().yaw % 360) + 360) % 360), senior.status().marked], [90, false], 'it turns to whoever talks, and the sign rests meanwhile');
  assert.equal(senior.root.getLocalPosition().y, .25);
  senior.dispose();
  assert.equal(campusRoot.children.length, 0);
  campusRoot.destroy();
});

test('the buyer stands behind the stall and looks over it, also when the model is not there', async t => {
  t.mock.method(console, 'warn', () => {});
  const { createLifeSenior } = await import('../src/life-loop/life-senior.js'), { LIFE_BUYER, LIFE_STALL } = await import('../src/life-loop/life-loop-places.js');
  const campusRoot = new pc.Entity('campus', app), asked = [];
  app.root.addChild(campusRoot);
  const buyer = createLifeSenior({ app, campusRoot, person: LIFE_BUYER, load: async url => { asked.push(url); throw new Error('gone'); } }), { x, z } = LIFE_BUYER.position;
  assert.ok(z > LIFE_STALL.position.z, 'behind the counter, seen from the path');
  for (const _ of [1, 2]) { buyer.update(.1, { x, z: z - 20 }, { calls: true }); await new Promise(resolve => setTimeout(resolve)); }
  buyer.update(.1, { x, z: z - 20 }, { calls: true });
  assert.deepEqual([asked.length, buyer.status().state, buyer.status().marked, Math.abs(buyer.status().yaw % 360)], [1, 'PLAIN', true, 180]);
  const file = new URL(asked[0]);
  assert.match(file.pathname, /\/assets\/npcs\/lod-pilot\/026\/mid\.glb$/);
  assert.ok(existsSync(file), 'a figure the World ships already');
  buyer.dispose();
  assert.equal(campusRoot.children.length, 0);
  campusRoot.destroy();
});

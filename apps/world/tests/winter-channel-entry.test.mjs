import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDocument } from './helpers/inkyung-daily-environment.mjs';
const { bindWinterPlay } = await import('../src/winter/play.js');

test('winter connection keeps a tab opened while waiting but never carries it to a replacement session', () => {
  const doc = fakeDocument(), create = doc.createElement;
  doc.createElement = tag => Object.assign(create(tag), {
    dataset: {},
    appendChild(node) { node.parentElement = this; node.parentNode = this; this.children.push(node); return node; },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  });
  const online = { channel: 'winter', switchChannel() {}, transport: {} };
  let tick;
  bindWinterPlay({
    doc, online, app: { on(name, cb) { if (name === 'update') tick = cb; }, once() {} },
    outside: () => true, available: () => true, controller: { grounded: true },
    player: { getLocalPosition: () => ({ x: 0, z: 0 }), getLocalRotation: () => ({ y: 0, w: 1 }) }
  });
  tick(0);
  const [panel, , toggle] = doc.getElementById('winter-play').children;
  const [tabs, , , actions] = panel.children;
  toggle.fire('click');
  tabs.children.find(b => b.dataset.tab === 'match').fire('click');
  tick(0);
  assert.equal(panel.hidden, false);
  assert.equal(actions.children.length, 0);
  online.transport.winter = { sid: 'first', scene: { objects: [] } };
  tick(0);
  assert.equal(panel.hidden, false);
  assert.ok(actions.children.some(b => b.dataset.mode === 'target'));
  online.transport.winter = { sid: 'next', scene: { objects: [] } };
  tick(0);
  assert.equal(panel.hidden, true);
});

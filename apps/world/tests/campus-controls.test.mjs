import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createContextActionController, actionPictogram } from '../src/context-action.js';
import { exitCue, createExitCue } from '../src/ui/campus-exit.js';
import { JEONGSEOK_LOBBY_ROOM_ID, JEONGSEOK_ROOMS } from '../src/jeongseok/interior-rooms.js';

function fixture(shortcut = 'F', mode = 'phone') {
  const added = [];
  const doc = {
    body: {dataset:{campusUi:mode}, append(el) { added.push(el); }},
    createElement() {
      const attrs = new Map(), events = new Map();
      return {
        ownerDocument: doc, dataset:{}, hidden:false,
        getAttribute: key => attrs.get(key),
        setAttribute: (key, value) => attrs.set(key, String(value)),
        removeAttribute: key => attrs.delete(key),
        addEventListener: (key, fn) => events.set(key, fn),
        fire: (key, detail = 1) => events.get(key)({detail, stopPropagation(){}})
      };
    }
  };
  const button = doc.createElement();
  button.id = 'context-action';
  return {doc, button, added, slot:createContextActionController({button, shortcut, coarsePointer:true})};
}

test('All separate controller and entry glyphs ship in the guest build', async () => {
  const at = name => new URL('../' + name, import.meta.url);
  const read = name => readFile(at(name), 'utf8');
  const manifest = JSON.parse(await read('release/cloudflare-live/reference.json'));
  const root = 'assets/ui-icons/campus-v1/';
  const css = await read('src/ui/campus-controls.css') + await read('src/ui/campus-entry.css');
  const paths = new Set([...css.matchAll(/campus-v1\/([a-z-]+\.svg)/g)].map(m => m[1]));
  assert.deepEqual(paths, new Set(await readdir(at(root))));
  for (const name of ['run','walk','jump','boost','descend','rise','stick','chat','ride','door']) {
    assert.ok(paths.has(name + '.svg'), name);
  }
  for (const name of paths) {
    const svg = await read(root + name);
    assert.match(svg, /<svg[^>]+viewBox="0 0 32 32"/);
    assert.match(svg, /<path /);
    assert.doesNotMatch(svg, /<script|href=|<image|<foreignObject|\son\w+=/i);
    assert.equal(createHash('sha256').update(svg).digest('hex'), manifest.files[root + name]);
  }
});

test('Switching candidates only selects. Reordering keeps the current choice and removal clears it', () => {
  const {slot, button, added, doc} = fixture();
  let count = 0;
  slot.set('seat', {label:'앉기', targetId:'B', trigger:()=>++count});
  slot.set('npc', {label:'정석 안내원과 대화', priority:5});
  slot.set('missing', {label:'숨김', visible:false, priority:10});
  slot.refresh();
  assert.equal(button.dataset.pictogram, 'talk');
  const [cycle] = added;
  assert.match(cycle.getAttribute('aria-label'), /1\/2.*앉기/);
  cycle.fire('click');
  assert.equal(count, 0);
  slot.set('npc', {label:'안내원과 대화', priority:9});
  slot.refresh();
  assert.equal(button.dataset.pictogram, 'seat');
  button.fire('pointerdown');
  slot.refresh();
  button.fire('click');
  assert.equal(count, 1);
  slot.clear('seat'); slot.refresh();
  assert.ok(cycle.hidden);
  assert.equal(slot.active.id, 'npc');
  slot.set('seat', {label:'앉기'});
  slot.refresh();
  assert.equal(added.length, 1);
  assert.equal(cycle.hidden, false);
  delete doc.body.dataset.campusUi;
  slot.refresh();
  assert.equal(button.dataset.pictogram, undefined);
  assert.ok(cycle.hidden);
});

test('A touch cannot follow a different target, return to the first target, or survive suspension', () => {
  const {slot, button} = fixture();
  let count = 0;
  function set(targetId, disabled = false) {
    slot.set('seat', {targetId, label:'앉기', disabled, trigger:()=>++count});
    slot.refresh();
  }
  set('A');
  button.fire('pointerdown'); set('B'); set('A'); button.fire('click');
  button.fire('pointerdown'); button.fire('pointercancel'); button.fire('click');
  button.fire('pointerdown'); slot.setSuspended(true);
  assert.equal(slot.trigger(), false);
  slot.refresh(); slot.setSuspended(false); set('A'); button.fire('click');
  set('A', true); button.fire('click');
  assert.equal(count, 0);
  set('A'); button.fire('click', 0);
  assert.equal(count, 1);
});

test('Classic and transport keep independent shortcuts without a second selector', () => {
  for (const [key, mode] of [['F',''],['M','hud']]) {
    const {slot, button, added} = fixture(key, mode);
    slot.set('first', {label:'자전거 탑승', compactLabel:'탑승', icon:'🚲', priority:1});
    slot.set('second', {label:'하차'});
    slot.refresh();
    assert.equal(button.textContent, mode ? '탑승' : '🚲 탑승');
    assert.equal(button.getAttribute('aria-keyshortcuts'), key);
    assert.equal(added.length, 0);
    if (mode) assert.equal(button.dataset.pictogram, 'bike');
  }
  assert.equal(actionPictogram({label:'하차', pressed:true},true), 'leave');
});

test('Exit follows camera bearing and room-local destination, disappearing behind blocking UI', () => {
  const lobby = JEONGSEOK_LOBBY_ROOM_ID;
  const {x,z} = JEONGSEOK_ROOMS[lobby].exit.position;
  assert.equal(exitCue(lobby, {x,z:z+2}, 0), '캠퍼스 출구 ↓ 2m');
  assert.equal(exitCue(lobby, {x,z:z+2}, Math.PI), '캠퍼스 출구 ↑ 2m');
  assert.equal(exitCue(lobby, {x,z}, 0), '캠퍼스 출구 · 도착');
  assert.equal(exitCue('CAMPUS', {x,z}, 0), null);
  const {doc,added} = fixture();
  const draw = createExitCue(doc);
  draw(lobby,{x,z},0,false);
  assert.equal(added[0].textContent, '캠퍼스 출구 · 도착');
  draw(lobby,{x,z},0,true);
  assert.ok(added[0].hidden);
  draw(lobby,{x,z},0,false);
  assert.equal(added[0].hidden, false);
  draw(null,{x,z},0,false);
  assert.ok(added[0].hidden);
});

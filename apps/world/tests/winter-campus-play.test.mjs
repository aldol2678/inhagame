import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDocument, Element, realEngine } from './helpers/inkyung-daily-environment.mjs';
import { CloudflareLiveTransport } from '../src/network/cloudflare-live-transport.js';
const { bindCampusPlay } = await import('../src/winter/campus-play.js');
const { createCampusSnow } = await import('../src/winter/campus-snow.js');

test('room-owned flight and hit FX are bounded, single use and removed on teardown', async () => {
  const { app,root } = await realEngine();
  const hits = [];
  const snow = createCampusSnow({ app,root, react:e => hits.push(e.id) });
  const shot = { t:'campus-shot', id:'a', origin:{ x:3,y:1,z:2 }, velocity:{ x:1,y:1,z:0 }, now:0, received:0 };
  const end = { t:'campus-impact', id:'a', at:{ x:3.1,y:1,z:2 }, hit:'B', now:100, received:100 };
  try {
    snow.update([shot,shot], 110);
    const group = root.findByName('CampusSnow');
    assert.equal(group.children.length, 1);
    assert.ok(Math.abs(group.children[0].getLocalPosition().x - 3.05) < .001);
    snow.update([end,end,shot], 140);
    assert.deepEqual(hits, []);
    snow.update([], 160);
    assert.deepEqual(hits, ['a']);
    assert.equal(group.children[0].name, 'campus-puff');
    snow.update([shot,end,{...end,id:'reversed'}, {...shot,id:'reversed'}], 700);
    assert.equal(group.children.length, 0);
    snow.update([{...shot,id:'stale'}], 3000);
    assert.equal(group.children.length, 0);
    snow.update(Array.from({ length:32 }, (_,i) => ({ ...shot, id:'b'+i, received:4000 })), 4100);
    assert.equal(group.children.length, 16);
    snow.update([], 7000);
    assert.equal(group.children.length, 0);
    assert.deepEqual(hits, ['a']);
  } finally {
    snow.destroy();
    assert.equal(root.findByName('CampusSnow'), null);
    app.destroy();
  }
});

test('a replaced socket cannot fire, carry a shot or restore old consent', () => {
  const sockets = [];
  class Socket {
    constructor() { this.readyState = 1; sockets.push(this); }
    receive(packet) { this.onmessage({ data:JSON.stringify(packet) }); }
    close() {}
    send() {}
  }
  const link = new CloudflareLiveTransport({
    getSessionId:() => '11111111-1111-4111-8111-111111111111', getChannel:() => 'winter',
    WebSocketImpl:Socket, windowTarget:{location:{href:'http://localhost/'}}
  });
  const open = () => {
    link.joinPlaceZone('AREA_CENTRAL_LAWN', { userId:'guest' });
    sockets.at(-1).receive({ t:'welcome', self:{ userId:'guest',sessionId:'s'+sockets.length }, members:[], poses:[] });
  };
  try {
    open();
    const old = link.winter;
    sockets[0].receive({ t:'campus-join', seq:2, enabled:false });
    sockets[0].receive({ t:'campus-join', seq:1, enabled:true });
    assert.equal(old.consent.enabled, false);
    for (let i=0;i<60;i++) sockets[0].receive({ t:'campus-shot', id:i });
    assert.equal(old.events.length, 48);
    open();
    sockets[0].receive({ t:'campus-join', seq:3, enabled:true });
    assert.equal(link.winter.consent, undefined);
    assert.equal(link.winter.events, undefined);
    assert.equal(link.sendWinter(old, {op:'campus-join',enabled:true,seq:4}), false);
  } finally { link.destroy(); }
});

test('no capability, conflicts, ordinary zone handoff, reconnect and channel exit', () => {
  const doc = fakeDocument(), create = doc.createElement;
  doc.defaultView = new Element('window');
  doc.createElement = tag => Object.assign(create(tag), { dataset:{} });
  const sent = [];
  const transport = { sendWinter(session,input) { sent.push([session.zone,input]); return true; } };
  const online = { channel:'winter', transport, network:{publisher:{lastSentAt:Date.now()}} };
  let blocked = false;
  const controller = { grounded:true,
    boardSled() { this.onSled = this.mounted = true; this.groundMotion = { speed:0 }; return true; },
    dismountSled() { this.onSled = this.mounted = false; return true; }
  };
  const free = bindCampusPlay({ doc, online, controller, orbit:{canvas:new Element('canvas')},
    outside:()=>true, available:()=>true, conflict:()=>blocked, menuOpen:()=>false, closeMenu(){}, busy:()=>false });
  const tick = () => free.update(transport.winter, {}, Date.now());
  const open = (zone, campus) => {
    transport.room = {userId:'A',channel:'winter',placeZoneId:zone};
    transport.winter = {zone,sid:zone,scene:{objects:[],campus}};
    tick();
  };
  open('lawn');
  assert.deepEqual(free.actions(), []);
  open('lawn', 1);
  blocked = true;
  const ride = () => free.act({ op:'campus-ride' });
  ride();
  assert.ok(!controller.onSled);
  blocked = false;
  free.act({op:'campus-join',enabled:true});
  transport.winter.consent = {seq:1,enabled:true};
  tick();
  ride();
  assert.ok(controller.onSled);
  transport.room = {userId:'A',channel:'winter',placeZoneId:'gate'};
  transport.winter = null;
  tick();
  assert.ok(controller.onSled);
  transport.winter = {zone:'gate',sid:'gate',scene:{objects:[],campus:1}};
  tick();
  assert.ok(controller.onSled);
  assert.deepEqual(sent.map(([zone,e]) => [zone,e.enabled]), [['lawn',true],['gate',true]]);
  open('gate',1);
  assert.equal(controller.onSled,false);
  assert.equal(sent.length,2);
  ride();
  free.clear();
  assert.equal(controller.onSled,false);
  assert.equal(doc.getElementById('winter-free').hidden,true);
  free.destroy();
});

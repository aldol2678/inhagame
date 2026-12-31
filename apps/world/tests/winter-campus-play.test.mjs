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

test('a visible flight survives a slow render once without replaying a stale pair', async () => {
  const { app,root } = await realEngine();
  const hits = [];
  const snow = createCampusSnow({ app, root, react:e => hits.push(e.id) });
  const shot = { t:'campus-shot', id:'slow', origin:{ x:3,y:1,z:2 }, velocity:{ x:1,y:1,z:0 }, now:0, received:0 };
  const end = { t:'campus-impact', id:'slow', at:{ x:4,y:1,z:2 }, hit:'B', now:689, received:689 };
  try {
    snow.update([shot], 160);
    const group = root.findByName('CampusSnow');
    snow.update([end,end], 1450);
    assert.deepEqual(hits, ['slow']);
    assert.deepEqual(group.children.map(c => c.name), ['campus-puff']);
    snow.update([end], 2000);
    snow.update([{...shot,id:'backlog',received:2100}, {...end,id:'backlog',received:2789}], 3550);
    snow.update([{...shot,id:'expired',received:4000}], 4100);
    snow.update([{...end,id:'expired',received:4689}], 8000);
    assert.deepEqual(hits, ['slow']);
    assert.equal(group.children.length, 0);
  } finally {
    snow.destroy();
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

test('campus release survives slow frames, flushes a moving pose once, never crosses a session', t => {
  t.mock.timers.enable({ apis:['Date'], now:100000 });
  const doc = fakeDocument(), create = doc.createElement;
  const win = doc.defaultView = new Element('window');
  doc.createElement = tag => Object.assign(create(tag), { dataset:{} });
  const local = { x:6, y:1.15, z:-33, yaw:0 };
  const player = { getLocalPosition:()=>local, getLocalRotation:()=>({y:0,w:1}) };
  const orbit = { canvas:new Element('canvas'), camera:{
    getPosition:()=>({x:6,y:2,z:35}), camera:{screenToWorld:()=>({x:6,y:1.8,z:34})}
  }};
  const sent = [];
  const publisher = { last:local, lastSentAt:Date.now(), forceSnapshot(){ this.forced = true; } };
  const room = sid => ({sid,zone:'lawn',scene:{objects:[],campus:1,campusLook:1},consent:{enabled:true,seq:1}});
  const transport = { winter:room('one'), sendWinter(s,input){ sent.push(input); return true; } };
  const online = { channel:'winter',transport,network:{publisher,sampleRemotes:()=>[]} };
  const controller = { grounded:true };
  const free = bindCampusPlay({ doc, online, player, controller, orbit, outside:()=>true, available:()=>true,
    conflict:()=>false, menuOpen:()=>false, closeMenu(){}, busy:()=>false });
  const tick = dt => { t.mock.timers.tick(dt); free.update(transport.winter, local, Date.now()); };
  const release = () => {
    win.fire('keydown',{code:'KeyR'});
    t.mock.timers.tick(320);
    win.fire('keyup',{code:'KeyR'});
    win.fire('keyup',{code:'KeyR'});
  };
  tick(0);
  release();
  tick(740);
  tick(50);
  assert.deepEqual(sent.map(x=>x.op),['campus-throw']);
  tick(900);
  controller.moving = true;
  release();
  tick(800);
  assert.equal(sent.length,1);
  publisher.forced = false;
  publisher.lastSentAt = Date.now();
  tick(50);
  tick(70);
  assert.equal(sent.length,2);
  tick(950);
  release();
  transport.winter = room('two');
  publisher.forced = false;
  tick(50);
  assert.equal(sent.length,2);
  release();
  win.fire('blur');
  publisher.forced = false;
  tick(50);
  assert.equal(sent.length,2);
  free.destroy();
});

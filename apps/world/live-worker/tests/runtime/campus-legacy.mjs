// W09. Pass the path to a separate #543 checkout (repository root).
// Feed the current room's v1 packets through the actual old client and avatar.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TestRoom, ZONE } from '../support.mjs';
import { encodePose, validatePose as currentValidate } from '../../../src/network/protocol.js';
import { remoteMountState as currentMount } from '../../../src/mounts/mount-kinds.js';
import { realEngine } from '../../../tests/helpers/inkyung-daily-environment.mjs';

assert.ok(process.argv[2], 'Supply the base repository root');
const root = resolve(process.argv[2]);
const base = execFileSync('git', ['rev-parse','HEAD'], { cwd:root, encoding:'utf8' }).trim();
const legacy = path => import(pathToFileURL(resolve(root,'apps/world/src',path)));
const { validatePose, mountOf } = await legacy('network/protocol.js');
const { remoteMountState } = await legacy('mounts/mount-kinds.js');
const { CAMPUS_KART_ID } = await legacy('mounts/campus-kart-world.js');
const { RemotePlayerManager } = await legacy('network/remote-player-manager.js');
const { createRemoteAvatarFactory } = await legacy('online/remote-avatar.js');

const { app, pc, document:doc } = await realEngine();
const create = doc.createElement;
doc.createElement = tag => Object.assign(create(tag), {dataset:{}});
const assets = [];
app.assets.loadFromUrl = (url, type, cb) => {
  assets.push(url);
  cb(new Error('Use the public fallback avatar'));
};
const camera = new pc.Entity('camera');
app.root.addChild(camera);
camera.addComponent('camera');
const factory = createRemoteAvatarFactory({ app, parent:app.root, camera, canvas:app.graphicsDevice.canvas, doc });
const room = new TestRoom({ winter:true });
const a = room.join('rider'), b = room.join('oldviewer');
const packet = (seq,anim,mount,x) => encodePose(seq, { x,y:1.15,z:3,yaw:80,vx:4,vz:1,anim,mount });
function receiver(ws) {
  const hello = ws.of('welcome')[0];
  const presence = hello.members.find(p => p.userId === 'rider');
  const manager = new RemotePlayerManager({
    localSessionId:hello.self.sessionId, localUserId:hello.self.userId, interpolation:{ delayMs:100 }
  });
  assert.ok(manager.upsertPresence(presence,room.clock.t));
  return { manager, avatar:factory(presence) };
}
const log = [];
function check({manager,avatar}, {p,sid}, caseName, riding) {
  if (riding) {
    assert.equal(p.mount, 'kart');
    assert.equal(p.mountExact, 'sled');
    assert.equal(currentMount(currentValidate(p).pose).mountId, 'mount.winter_sled');
  }
  const result = validatePose(p);
  assert.ok(result.ok);
  assert.equal(mountOf(result.pose.anim,result.pose.mount,result.pose.mountExact), riding ? 'kart' : null);
  assert.equal(manager.receivePose(sid,p,room.clock.t,ZONE).accepted, true);
  const [sample] = manager.sample(room.clock.t+100);
  assert.deepEqual(remoteMountState(sample), { mounted:riding, mountId:riding ? CAMPUS_KART_ID : null });
  avatar.update(sample, 1/60);
  assert.equal(avatar.entity.mountKind, riding ? CAMPUS_KART_ID : null);
  assert.equal(avatar.entity.findByName('Rider_CampusKart').enabled, riding);
  assert.equal(avatar.entity.findByName('Public_QA_Carrier').enabled, false);
  assert.equal(avatar.entity.getLocalPosition().x, p.x);
  assert.equal(manager.stats.poseInvalid, 0);
  log.push({ case:caseName, seq:p.seq, x:p.x, anim:p.anim, wire:[p.mount,p.mountExact],
    legacyMount:avatar.entity.mountKind, kartVisible:avatar.entity.findByName('Rider_CampusKart').enabled });
}
try {
  const live = receiver(b);
  const send = (p,label,riding) => {
    room.clock.t += 250;
    room.say(a, { t:'pose',p });
    check(live, b.of('pose').at(-1), label, riding);
  };
  send(packet(1,'walk',null,10), 'walk', false);
  send(packet(2,'fly','sled',11), 'mount', true);
  send(packet(3,'fly','sled',12), 'moving', true);
  room.wake();
  const c = room.join('lateviewer'), late = receiver(c);
  check(late, c.of('welcome')[0].poses[0], 'late-after-awake', true);
  send(packet(4,'walk',null,13), 'dismount', false);
  check(late, c.of('pose').at(-1), 'late-dismount', false);
  send(packet(5,'fly','sled',14), 'remount', true);
  send(packet(6,'idle',null,15), 'stop', false);
  assert.deepEqual([...new Set(assets)], ['/assets/induck-v3.glb']);
  live.avatar.destroy();
  late.avatar.destroy();
  console.log(JSON.stringify({ time:new Date(), base, runtime:process.version, engine:pc.version,
    device:'NullGraphicsDevice', scope:'in-memory sockets, legacy fallback avatar, no pixels', log },null,2));
} finally { app.destroy(); }

import assert from 'node:assert/strict';
import test from 'node:test';
import { fillBiryongTower } from '../src/biryong/biryong-geometry.js';
import { BIRYONG_CENTER as C, BIRYONG_MAIN_PILLAR as P, BIRYONG_PLATFORM,
  BIRYONG_LOWER_PILLARS, ECHO_STONES, ECHO_STONE_SIZE } from '../src/biryong/biryong-layout.js';

function record(tier) {
  const calls = [];
  const batch = new Proxy({}, {get: (_, type) => (...args) => calls.push({type,args})});
  fillBiryongTower(batch,tier);
  return calls;
}

test('tower has a continuous square shaft within the existing column collision envelope', () => {
  const shaft = record('BASE').find(({type,args:[,p,s]}) => type === 'box' &&
    p[0] === C.x && p[2] === C.z && s[1] === P.height);
  assert.ok(shaft,'square shaft');
  const [,,[width,height,depth]] = shaft.args;
  assert.equal(width,depth);
  assert.ok(height > BIRYONG_PLATFORM.height);
  assert.ok(Math.hypot(width,depth)/2 <= P.baseRadius*Math.cos(Math.PI/10));
});

test('four short upright stone piers remain within their existing circular footprints', () => {
  const base = record('BASE');
  for(const p of BIRYONG_LOWER_PILLARS){
    const x=C.x+Math.cos(p.angle*Math.PI/180)*p.distance;
    const z=C.z+Math.sin(p.angle*Math.PI/180)*p.distance;
    const pier=base.find(({type,args:[,pos,s]}) => type==='box' &&
      Math.hypot(pos[0]-x,pos[2]-z)<1e-8 && s[1]===p.height);
    assert.ok(pier,p.id);
    const [,,[w,,d]]=pier.args;
    assert.ok(Math.hypot(w,d)/2 <= p.radius*Math.cos(Math.PI/8));
  }
});

test('all 18 echo stones use sloping tops within the existing footprints', () => {
  const near=record('NEAR');
  for(const stone of ECHO_STONES){
    const body=near.find(({type,args:[,p,s]}) => type==='box' &&
      p[0]===stone.x && p[2]===stone.z && s[1] < stone.height && s[1] > stone.height*.7);
    assert.ok(body,stone.id);
    assert.ok(body.args[2][0] <= ECHO_STONE_SIZE.width && body.args[2][2] <= ECHO_STONE_SIZE.depth);
    assert.equal(body.args[3],stone.yaw);
    assert.ok(near.some(({type,args})=>type==='quad' && args.slice(1).some(
      ([x,y,z])=> Math.hypot(x-stone.x,z-stone.z)<.25 && y===stone.height
    )),stone.id+' cap');
  }
});

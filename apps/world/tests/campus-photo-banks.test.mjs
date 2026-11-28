import test from 'node:test';
import assert from 'node:assert/strict';
import { FacilityMeshBatch } from '../src/facility-mesh-batch.js';
import { fillHallStairs } from '../src/main-hall-stairs.js';
import { fillPondSurroundingsBase } from '../src/pond-surroundings-geometry.js';
import { MAIN_HALL_APPROACH as H, hallApproachHeight } from '../src/main-hall-approach.js';
import { POND_RING,edgeFrame,roadviewGroundHeight } from '../src/roadview-layout.js';
import { INKYUNG_DOCK,INKYUNG_WATER_Y } from '../src/mounts/duck-boat-motion.js';
import { FISHING_SPOTS,FISHING_SPOT_RADIUS } from '../src/activity/fishing-spots.js';
import { polygonOverlap } from '../src/polygon-collision.js';
const verts=(b,color)=>{
  const p=b.groups.get(color)?.positions??[];
  return Array.from({length:p.length/3},(_,i)=>p.slice(3*i,3*i+3));
};

test('visible stone bank drops to the pond from the bounded promenade-side strip',()=>{
  const batch=fillPondSurroundingsBase(new FacilityMeshBatch());
  const bank=verts(batch,'#8c8a7c');
  assert.ok(bank.length>120,'missing shaped stone bank');
  const f=edgeFrame(POND_RING,1);
  for(const [x,y,z] of bank){
    const p=f.local({x,z});
    assert.ok(p.u>=f.length*.22-1e-8&&p.u<=f.length*.78+1e-8);
    assert.ok(p.out>.01&&p.out<1.01);
    assert.ok(!polygonOverlap(x,z,POND_RING));
    assert.ok(Math.hypot(x-INKYUNG_DOCK.shore.x,z-INKYUNG_DOCK.shore.z)>2);
    for(const {position:q} of FISHING_SPOTS)assert.ok(Math.hypot(x-q.x,z-q.z)>FISHING_SPOT_RADIUS+.25);
    assert.ok(y<=.26);
  }
  assert.ok(bank.some(v=>v[1]>=.17),'land-side crest reads above flat ground');
  assert.ok(bank.some(v=>v[1]<=INKYUNG_WATER_Y+.02),'water-side toe is close to water');
  assert.equal(INKYUNG_WATER_Y,.025);
  for(const out of [1.15,3.2,5.4]){
    const p=f.at(f.length*.5,out);
    assert.equal(roadviewGroundHeight(p.x,p.z),0);
  }
});

test('both hall stair flanks get stone courses tied to the original grade',()=>{
  const b=fillHallStairs(new FacilityMeshBatch());
  const v=verts(b,'#918c80');
  assert.ok(v.length>100,'missing retaining-stone courses');
  const f=H.frame;
  const groups=new Set();
  for(const [x,y,z] of v){
    const {u,out}=f.local({x,z}),side=u-f.length/2;
    groups.add(Math.sign(side));
    assert.ok(Math.abs(side)>H.width/2);
    assert.ok(out>=H.landing-1e-8&&out<=H.landing+H.run+1e-8);
    assert.ok(Math.abs(y-hallApproachHeight(x,z))<.09,'seated in original slope');
  }
  assert.deepEqual([...groups].sort(),[-1,1]);
  assert.equal(H.steps,15);
  const upper=f.at(f.length/2,1), foot=f.at(f.length/2,7);
  assert.equal(roadviewGroundHeight(upper.x,upper.z),1.35);
  assert.equal(roadviewGroundHeight(foot.x,foot.z),0);
});

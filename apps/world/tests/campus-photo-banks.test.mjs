import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/use-vendored-playcanvas.mjs';
// Resolve the runtime modules after the test loader has registered.
const { FacilityMeshBatch } = await import('../src/facility-mesh-batch.js');
const { fillHallStairs } = await import('../src/main-hall-stairs.js');
const { fillPondSurroundingsBase } = await import('../src/pond-surroundings-geometry.js');
const { MAIN_HALL_APPROACH: H, HALL_STAIR_FLIGHTS, hallApproachHeight } = await import('../src/main-hall-approach.js');
const { POND_RING,edgeFrame,roadviewGroundHeight } = await import('../src/roadview-layout.js');
const { INKYUNG_DOCK,INKYUNG_WATER_Y } = await import('../src/mounts/duck-boat-motion.js');
const { FISHING_SPOTS,FISHING_SPOT_RADIUS } = await import('../src/activity/fishing-spots.js');
const { polygonOverlap } = await import('../src/polygon-collision.js');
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

test('three stone bands sit on the shared middle terrace, separated from the side stair treads',()=>{
  const b=fillHallStairs(new FacilityMeshBatch());
  const v=['#706d60','#8a8172','#989081'].flatMap(color=>verts(b,color));
  assert.ok(v.length>120,'missing terraced stone courses');
  const f=H.frame;
  const [west,east]=HALL_STAIR_FLIGHTS;
  const bands=[[H.landing,2.06],[3.16,3.86],[4.8,5.52]].map(([start,foot])=>({start,foot,tops:new Set(),hasFoot:false}));
  for(const [x,y,z] of v){
    const {u,out}=f.local({x,z}),side=u-f.length/2;
    assert.ok(side>=west.u+west.width/2-1e-8&&side<=east.u-east.width/2+1e-8);
    assert.ok(out>=H.landing-1e-8&&out<=H.landing+H.run+1e-8);
    if(side>west.u+west.width/2+.001&&side<east.u-east.width/2-.001)
      assert.ok(Math.abs(y-hallApproachHeight(x,z))<1e-6,'stone shares the terrace support');
    const band=bands.find(q=>out>q.start+.01&&out<=q.foot+1e-8);
    assert.ok(band,'stone remains on the existing slope face below the grass');
    if(Math.abs(out-band.foot)<1e-8)band.hasFoot=true;
    else band.tops.add(out.toFixed(4));
  }
  assert.ok(bands.every(({hasFoot,tops})=>hasFoot&&tops.size>5),'all three bands keep their original foot and gain an irregular grass edge');
  assert.equal(H.steps,15);
  const upper=f.at(f.length/2,1),foot=f.at(f.length/2,7);
  assert.equal(roadviewGroundHeight(upper.x,upper.z),1.35);
  assert.equal(roadviewGroundHeight(foot.x,foot.z),0);
});

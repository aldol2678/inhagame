import test from 'node:test';
import assert from 'node:assert/strict';
import { MAIN_HALL_APPROACH as H, HALL_STAIR_FLIGHTS as flights } from '../src/main-hall-approach.js';
import { roadTreeClear } from '../src/campus-road-layout.js';
import { HALL_ENTRY_WALKS, HALL_UPPER_WALK } from '../src/main-hall-walkway-layout.js';
import { campusNavGraphData, isCampusSegmentClear } from '../src/navigation/campus-navigation.js';
import { HALL_LAWN_MEMORIALS, HALL_ROCKET_COLLIDER, HALL_MEMORIAL_LAWN_ID } from '../src/main-hall-memorials.js';
import { geoToWorld } from '../src/geo-coordinates.js';
import { SITE_FEATURES } from '../src/basic-campus.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { canOccupy } from '../src/world-collision.js';
import { RETURN_ANCHORS } from '../src/rooms/room-registry.js';
import { RenderChunkRegistry } from '../src/render-chunk-registry.js';
import { PlayerController } from '../src/player-controller.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
const pt=(u,v)=>H.frame.at(H.frame.length/2+u,v);
const ground=({x,z})=>roadviewGroundHeight(x,z);
test('two side stair flights share the actual drawn treads and centre is a terraced slope',()=>{
 assert.equal(flights.length,2);
 assert.ok(flights[0].u+flights[0].width/2<0&&flights[1].u-flights[1].width/2>0);
 for(const q of flights){
   for(let i=0;i<H.steps;i++)close(ground(pt(q.u,H.landing+H.run*(i+.5)/H.steps)),H.height*(H.steps-i)/H.steps);
 }
 close(ground(pt(0,2.65)),.86);close(ground(pt(0,4.4)),.43);close(ground(pt(0,6.1)),0);
 close(ground(pt(0,.95)),H.height);
});

test('both side stairs connect the cross lane and upper entrance; no GPS route crosses the planted centre',()=>{
 assert.equal(HALL_ENTRY_WALKS.length,2);
 for(const [i,route] of HALL_ENTRY_WALKS.entries()){
   close(ground(route.points[0]),0);
   close(ground(route.points.at(-1)),H.height);
   assert.ok(route.points.every(p=>Math.abs(H.frame.local(p).u-H.frame.length/2-flights[i].u)<.03));
   assert.ok(campusNavGraphData().edges.some(e=>e.lineId===route.id));
   for(let j=1;j<route.points.length;j++)assert.ok(isCampusSegmentClear(route.points[j-1],route.points[j]));
 }
 assert.ok(HALL_UPPER_WALK.points.every(p=>ground(p)===H.height));
 assert.ok(campusNavGraphData().edges.some(e=>e.lineId===HALL_UPPER_WALK.id));
 const exit=RETURN_ANCHORS.MAIN_HALL_ROOM_EXIT_RETURN.position;
 close(ground(exit),0);assert.ok(canOccupy(exit));
});

test('the two stairways work with the real ground movement controller in both directions',()=>{
 globalThis.window={addEventListener(){}};globalThis.document={getElementById(){return null;}};
 for(const s of flights){
   let p={...pt(s.u,H.landing+H.run+1),y:1.15};
   const entity={getLocalPosition:()=>({...p}),setLocalPosition(x,y,z){p={x,y,z};},setLocalEulerAngles(){}};
   const controller=new PlayerController(entity,{bindInput:false});
   for(const q of [pt(s.u,.95),pt(0,.95),pt(s.u,.95),pt(s.u,H.landing+H.run+1)]){
     for(let k=0;k<500;k++){
       const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
       if(d<.08)break;
       controller.setAssistedMovement({x:dx,z:dz});controller.update(Math.min(1/60,d/7),0);
       close(p.y-1.15,ground(p));assert.ok(controller.grounded);
     }
     assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<.08);
   }
 }
});

test('field monuments occupy the west lawn between Jeongseok and Main Hall, not the old front lawn',()=>{
 const region=SITE_FEATURES.find(s=>s.id===HALL_MEMORIAL_LAWN_ID);
 const trees=new RenderChunkRegistry().chunks.flatMap(chunk=>chunk.trees);
 const rejected=SITE_FEATURES.find(s=>s.id==='site_218221011');
 assert.equal(region.id,'site_218215618');
 for(const p of HALL_LAWN_MEMORIALS){
   assert.ok(!polygonOverlap(p.x,p.z,rejected.vertices));
   assert.ok(roadTreeClear(p,p.radius+.25));
   assert.ok(trees.every(t=>Math.hypot(t.x-p.x,t.z-p.z)>p.radius+2.35),'artifact clears both existing trunks and canopies');
   for(let i=0;i<32;i++){
     const a=i*Math.PI/16;assert.ok(polygonOverlap(p.x+p.radius*Math.cos(a),p.z+p.radius*Math.sin(a),region.vertices));
   }
 }
 const [rocket,capsule]=HALL_LAWN_MEMORIALS;
 for(const [actual,expected,label] of [
   [rocket,geoToWorld(37.449398,126.653307),'satellite plinth'],
   [capsule,geoToWorld(37.44917,126.65317),'photo-matched curved curb']
 ])assert.ok(Math.hypot(actual.x-expected.x,actual.z-expected.z)<.5,label);
 const spacing=Math.hypot(rocket.x-capsule.x,rocket.z-capsule.z);
 assert.ok(rocket.x>capsule.x&&rocket.z>capsule.z&&spacing>12.5&&spacing<15.5,'capsule is about 28 m SSW');
 assert.ok(polygonOverlap(HALL_LAWN_MEMORIALS[0].x,HALL_LAWN_MEMORIALS[0].z,HALL_ROCKET_COLLIDER.polygon));
});

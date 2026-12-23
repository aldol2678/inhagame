import test from 'node:test';
import assert from 'node:assert/strict';
import * as layout from '../src/back-approach-layout.js';
import {createCampusNavigation, isCampusSegmentClear, canConnectCampusJunction} from '../src/navigation/campus-navigation.js';
import {studentCenterFrontPoint} from '../src/student-center-front.js';
import {BACK_GATE} from '../src/back-gate-layout.js';
import {roadviewGroundHeight, POND_RING} from '../src/roadview-layout.js';
import {polygonOverlap} from '../src/polygon-collision.js';
import {PlayerController} from '../src/player-controller.js';
import {fillBackApproaches} from '../src/back-approach-geometry.js';

test('navigation from Student Center to the back gate takes a clear path around the north pond corner',()=>{
 const start=studentCenterFrontPoint(), solver=createCampusNavigation().solver;
 for(const [a,b] of [[start,BACK_GATE],[BACK_GATE,start]]){
  const route=solver.solve(a,b);
  assert.equal(route.mode,'NETWORK');
  assert.ok(route.accessDistance<.1 && route.egressDistance<.1, 'do not snap across the pond or skip the entry');
  assert.ok(route.distance<81,'the route does not detour to the opposite shore');
  assert.ok(route.points.some(p=>p.x>144&&p.z>43&&p.z<56));
  for(let i=1;i<route.points.length;i++)assert.ok(isCampusSegmentClear(route.points[i-1],route.points[i]));
  for(let i=1;i<route.points.length;i++){
   const [p,q]=route.points.slice(i-1,i+1);
   assert.ok(Array.from({length:25},(_,j)=>j/24).every(t=>!polygonOverlap(p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t,POND_RING,.24)));
  }
 }
});

test('the pedestrian link cannot auto-join a nearby but unpaved shortcut',()=>{
 const walk=layout.STUDENT_BACK_GATE_WALK;
 assert.ok(walk);
 assert.equal(canConnectCampusJunction(walk.points[0],walk.points[0],{fromLineId:walk.id,toLineId:'other',distance:1}),false);
});

test('the drawn northbound walk renders on existing relief and stays out of the pond',()=>{
 const faces=[];
 fillBackApproaches({triangle(color,...p){if(color==='#aaa69e')faces.push(p);}});
 assert.ok(faces.length>100);
 for(const [a,b,c] of faces){
  assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);
  for(const [x,y,z] of [a,b,c]){
   assert.ok(!polygonOverlap(x,z,POND_RING,0));
   assert.ok(Math.abs(y-roadviewGroundHeight(x,z)-.031)<1e-7);
  }
 }
});

test('the default campus controller walks the solved route both ways without stalls or sharp height jumps',()=>{
 globalThis.window={addEventListener(){}};
 globalThis.document={body:{dataset:{}},getElementById:()=>null};
 globalThis.HTMLElement=class{};
 const solver=createCampusNavigation().solver,start=studentCenterFrontPoint();
 for(const [a,b] of [[start,BACK_GATE],[BACK_GATE,start]]){
  const route=solver.solve(a,b),p={...a,y:roadviewGroundHeight(a.x,a.z)+1.15};
  const controller=new PlayerController({getLocalPosition:()=>({...p}),setLocalPosition:(x,y,z)=>Object.assign(p,{x,y,z}),setLocalEulerAngles(){}});
  for(const target of route.points.slice(1)){
   const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz),count=Math.ceil(d/.13);
   controller.setAssistedMovement({x:dx,z:dz});
   for(let i=0;i<count;i++){
    const y=p.y;
    controller.update(d/count/controller.walkSpeed);
    assert.ok(Math.abs(p.y-y)<.12,JSON.stringify(p));
    assert.ok(controller.grounded,JSON.stringify(p));
   }
   assert.ok(Math.hypot(p.x-target.x,p.z-target.z)<.025,JSON.stringify({p,target}));
  }
 }
});

test('Naver-checked route stays northbound from the park frontage to the gate instead of cutting west',()=>{
 const walk=layout.STUDENT_BACK_GATE_WALK,pts=walk.points;
 assert.deepEqual(pts.at(-1),BACK_GATE);
 assert.ok(walk.width>=2.9,'broad paved passage rather than a narrow garden path');
 assert.ok(pts.slice(1).every((p,i)=>p.z>pts[i].z),'no backtracking');
 assert.ok(pts.filter(p=>p.z>=51&&p.z<=94).every(p=>p.x>=142&&p.x<=146),'hold the straight park-side corridor');
 const route=createCampusNavigation().solver.solve(pts[0],BACK_GATE);
 assert.ok(route.distance<70);
 assert.ok(route.points.filter(p=>p.z>=58&&p.z<=95).every(p=>p.x>=142));
});

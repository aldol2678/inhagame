import test from 'node:test';
import assert from 'node:assert/strict';
import * as layout from '../src/back-approach-layout.js';
import * as geometry from '../src/back-approach-geometry.js';
import {BACK_GATE} from '../src/back-gate-layout.js';
import {createCampusNavigation,isCampusSegmentClear,canConnectCampusJunction} from '../src/navigation/campus-navigation.js';
import {roadviewGroundHeight} from '../src/roadview-layout.js';
import {PlayerController} from '../src/player-controller.js';
import {OBSTACLES} from '../src/campus-layout.js';
import {distanceToRoad,roadFrame} from '../src/campus-road-layout.js';

test('high-tech approach uses the real T-junction and preserves the northbound gate route',()=>{
 const p=layout.IIAC_HITECH_WALK, spine=layout.STUDENT_BACK_GATE_WALK;
 assert.ok(p,'approach exists');
 assert.ok(spine.points.some(q=>q===p.points[0]),'shares exact point with existing gate route');
 assert.deepEqual(p.points.at(-2),{x:159,z:75},'joins the current access road hub');
 const solver=createCampusNavigation().solver;
 for(const [a,b] of [[spine.points[0],p.points.at(-1)],[p.points.at(-1),spine.points[0]]]){
  const walk=solver.solve(a,b);
  assert.equal(walk.mode,'NETWORK'); assert.equal(walk.accessDistance,0); assert.equal(walk.egressDistance,0);
  assert.ok(walk.points.some(q=>Math.hypot(q.x-p.points[0].x,q.z-p.points[0].z)<.05));
  assert.ok(walk.points.some(q=>q.x>155&&q.z<66));
  for(let i=1;i<walk.points.length;i++)assert.ok(isCampusSegmentClear(walk.points[i-1],walk.points[i]));
 }
 assert.deepEqual(solver.solve(spine.points[0],BACK_GATE).points,spine.points);
 assert.equal(canConnectCampusJunction(p.points[0],p.points[0],{fromLineId:p.id,toLineId:'unpaved',distance:1}),false);
});

test('paving is sampled to actual ground and one wayfinding sign is outside both lanes',()=>{
 const p=layout.IIAC_HITECH_WALK;
 const signs=geometry.iiacWayfindingRecords();
 assert.equal(signs.length,1);assert.match(signs[0].label,/↑ 후문.*하이테크.*→/);assert.deepEqual(signs[0].normal,[0,0,-1]);
 const sign=layout.IIAC_WAYFINDING;assert.ok(OBSTACLES.some(o=>o.id===sign.id));
 assert.ok(signs[0].corners.every(p=>p[2]<sign.z-sign.radius),'sign text is in front of the pole, not obscured');
 for(const path of [p,layout.STUDENT_BACK_GATE_WALK])for(let i=1;i<path.points.length;i++)
  assert.ok(distanceToRoad(sign,{frame:roadFrame(path.points[i-1],path.points[i])})>path.width/2+.35);
 const faces=[];
 geometry.fillBackApproaches({triangle(color,...verts){if(color==='#bcb7aa')faces.push(verts);}});
 assert.ok(faces.length>90);
 for(const face of faces)for(const [x,y,z] of face)assert.ok(Math.abs(roadviewGroundHeight(x,z)+.031-y)<1e-7);
});

test('default movement reaches the forecourt and returns without a stall',()=>{
 globalThis.window={addEventListener(){}};globalThis.document={body:{dataset:{}},getElementById:()=>null};globalThis.HTMLElement=class{};
 const pts=layout.IIAC_HITECH_WALK.points;
 for(const line of [pts,[...pts].reverse()]){
  const q=line[0], p={...q,y:roadviewGroundHeight(q.x,q.z)+1.15};
  const c=new PlayerController({getLocalPosition:()=>({...p}),setLocalPosition:(x,y,z)=>Object.assign(p,{x,y,z}),setLocalEulerAngles(){}});
  for(const target of line.slice(1)){
   const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz),n=Math.ceil(d/.09);
   c.setAssistedMovement({x:dx,z:dz});for(let i=0;i<n;i++){const old=p.y;c.update(d/n/c.walkSpeed);assert.ok(Math.abs(old-p.y)<.12 && c.grounded,JSON.stringify(p));}
   assert.ok(Math.hypot(target.x-p.x,target.z-p.z)<.025,JSON.stringify({target,p}));
  }
 }
});

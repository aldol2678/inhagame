import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FACILITIES,FACILITY_COLLIDERS} from '../src/campus-facilities.js';
import {AGORA,ROADVIEW_OBSTACLES,roadviewGroundHeight} from '../src/roadview-layout.js';
import {campusNavGraph} from '../src/navigation/campus-navigation.js';
import {polygonOverlap} from '../src/polygon-collision.js';
import {fillAgoraEnclosingFacade,NORTH_PHOTO_COLORS} from '../src/north-campus-photo-geometry.js';
import {fillAgoraPhotoNear} from '../src/agora-photo-geometry.js';

const before=JSON.stringify({AGORA,ROADVIEW_OBSTACLES,FACILITY_COLLIDERS});
const record=()=>{ const calls=[];return {calls,...Object.fromEntries(['quad','triangle','tube','box','crown'].map(name=>[name,(...args)=>calls.push([name,...args])]))}; };

test('courtyard-facing arches use continuous glazing, not stacked strips',()=>{
 for(const id of ['bldg_06','bldg_09']){
  const b=record();fillAgoraEnclosingFacade(b,id,'NEAR');
  assert.ok(b.calls.some(([shape,color])=>shape==='triangle'&&color===NORTH_PHOTO_COLORS.darkGlass));
  assert.equal(b.calls.filter(([shape,color])=>shape==='box'&&color===NORTH_PHOTO_COLORS.glass).length,0);
  assert.ok(b.calls.some(([shape])=>shape==='tube'));
  assert.ok(b.calls.length<800);
 }
});

test('Agora shade posts share the guard edge and keep the central stair open',()=>{
 const b=record();fillAgoraPhotoNear(b);
 const tops=b.calls.filter(([shape,color])=>shape==='quad'&&color==='#487c73');
 const posts=b.calls.filter(([shape,color])=>shape==='box'&&color==='#8c7f6c');
 assert.equal(tops.length,2);assert.equal(posts.length,2);
 for(const [, ,point] of posts){
  const {u,out}=AGORA.frame.local({x:point[0],z:point[2]});
  assert.ok(Math.abs(out)<.07&&u<AGORA.stairStart-1);
 }
 assert.ok(tops.flatMap(q=>q.slice(2)).every(p=>p[1]>=AGORA.height+2.1));
 assert.equal(JSON.stringify({AGORA,ROADVIEW_OBSTACLES,FACILITY_COLLIDERS}),before);
});

test('park stone and planter are in the park and do not sit on existing routes',async()=>{
 const {HAWAII_PARK_DRESSING,fillHawaiiParkDressing}=await import('../src/hawaii-park-geometry.js');
 const f=FACILITIES.find(f=>f.id==='lmk_hawaii_park');
 for(const p of Object.values(HAWAII_PARK_DRESSING)){
  assert.ok(polygonOverlap(p.x,p.z,f.rings[0]));assert.ok(roadviewGroundHeight(p.x,p.z)<.12);
  const n=campusNavGraph().nearestEdgePoint(p,{maxDistance:60});
  assert.ok(Math.hypot(n.x-p.x,n.z-p.z)>3.5);
 }
 const b=record(); const signs=fillHawaiiParkDressing(b,f);
 assert.equal(signs.length,1); assert.equal(signs[0].label,'하와이-인하 공원');
 assert.ok(b.calls.filter(([shape])=>shape==='triangle').length===240);
 assert.ok(b.calls.length===242);
 const renderer=readFileSync(new URL('../src/facility-blockout.js',import.meta.url),'utf8');
 assert.match(renderer,/case|f\.id==='lmk_hawaii_park'/);
 assert.equal(JSON.stringify({AGORA,ROADVIEW_OBSTACLES,FACILITY_COLLIDERS}),before);
});

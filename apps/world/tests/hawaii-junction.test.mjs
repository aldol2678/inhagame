import test from 'node:test';
import assert from 'node:assert/strict';
import { HAWAII_JUNCTION, fillHawaiiJunction } from '../src/hawaii-park-geometry.js';
import { roadTreeClear, ROAD_SEGMENTS, distanceToRoad } from '../src/campus-road-layout.js';
import { SITE_FEATURES } from '../src/basic-campus.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { FLAT_GROUND_MAX_Y } from '../src/flat-ground-surface.js';

test('Hawaii corner marks only existing junction arms at flat road heights',()=>{
 const marks=[];
 fillHawaiiJunction({quad:(color,...vertices)=>marks.push({color,vertices}),
   crown(){},triangle(){}});
 const {arms,curb,pedestrianLawn}=HAWAII_JUNCTION;
 assert.equal(arms.length,2);
 assert.ok(arms.every(({segment,u,length})=>ROAD_SEGMENTS.includes(segment)&&u-length/2>0&&u+length/2<segment.frame.length));
 assert.ok(marks.length>14);
 for(const {vertices} of marks){
   for(const [x,y,z] of vertices)assert.ok(Number.isFinite(x+y+z)&&y<=FLAT_GROUND_MAX_Y);
   const [a,b,c]=vertices;
   assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);
 }
 assert.ok(curb.length>=7);
 const lawn=SITE_FEATURES.find(s=>s.id===pedestrianLawn);
 for(const {inner,outer} of curb){
   for(const p of [inner,outer]){
     assert.ok(roadTreeClear(p,.04));
     assert.ok(polygonOverlap(p.x,p.z,lawn.vertices));
   }
 }
});

test('Hawaii corner planting stays on the lawn outside existing circulation',()=>{
 const shrubs=[];
 fillHawaiiJunction({quad(){},crown:(color,position,scale)=>shrubs.push({position,scale}),triangle(){}});
 const lawn=SITE_FEATURES.find(s=>s.id===HAWAII_JUNCTION.pedestrianLawn);
 assert.equal(shrubs.length,HAWAII_JUNCTION.shrubs.length);
 assert.ok(shrubs.length>=4);
 for(const {position:[x,,z],scale:[w,h,d]} of shrubs){
   assert.ok(h<=.5);
   const r=Math.max(w,d)/2;
   assert.ok(roadTreeClear({x,z},r+.08));
   for(let i=0;i<8;i++)assert.ok(polygonOverlap(x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4),lawn.vertices));
 }
});

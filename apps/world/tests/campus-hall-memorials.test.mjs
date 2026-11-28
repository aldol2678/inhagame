import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BUILDINGS,SITE_FEATURES} from '../src/basic-campus.js';
import {CAMPUS_ROADS,CAMPUS_PATH_WIDTHS} from '../src/campus-road-layout.js';
import {OBSTACLES} from '../src/campus-layout.js';
import {polygonOverlap} from '../src/polygon-collision.js';

const load=()=>import('../src/main-hall-memorials.js');
function distance(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z;
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
}
test('rocket and time capsule fit the documented lawn and clear road, path and other obstacles',async()=>{
 const {HALL_LAWN_MEMORIALS}=await load();
 const lawn=SITE_FEATURES.find(f=>f.id==='site_218221011');
 const routes=[...CAMPUS_ROADS,...SITE_FEATURES.filter(f=>f.kind==='path').map(f=>({...f,width:(CAMPUS_PATH_WIDTHS[f.id]||3.5)+2.1}))];
 assert.deepEqual(HALL_LAWN_MEMORIALS.map(p=>p.id),['hall_ita7cr','hall_time_capsule']);
 for(const p of HALL_LAWN_MEMORIALS){
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16;
   assert.ok(polygonOverlap(p.x+Math.cos(a)*p.radius,p.z+Math.sin(a)*p.radius,lawn.vertices),p.id+' in lawn');
  }
  for(const r of routes)for(let i=1;i<r.vertices.length;i++)
   assert.ok(distance(p,r.vertices[i-1],r.vertices[i])>r.width/2+p.radius+.12,p.id+' clears '+r.id);
  for(const o of OBSTACLES.filter(o=>o.id!==p.id))
   assert.ok(!polygonOverlap(p.x,p.z,o.polygon,p.radius+.12),p.id+' clears '+o.id);
 }
 const [a,b]=HALL_LAWN_MEMORIALS;
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.radius+b.radius);
 assert.ok(OBSTACLES.some(o=>o.id===a.id),'rocket is solid');
});
test('sculpture and panel are on the exterior clear of the main entry and both models have one owner',async()=>{
 const {HALL_FOUNDING_WALL:w,fillHallMemorials}=await load();
 const hall=BUILDINGS[0].vertices;
 assert.ok(distance(w,hall[2],hall[3])<.01);
 assert.equal(polygonOverlap(w.x+w.normal.x*.12,w.z+w.normal.z*.12,hall),false);
 assert.equal(polygonOverlap(w.x-w.normal.x*.12,w.z-w.normal.z*.12,hall),true);
 let n=0;const batch=new Proxy({},{get:()=>()=>{n++}});
 assert.equal(fillHallMemorials(batch,'NEAR').length,0);
 assert.equal(n,0);
 assert.equal(fillHallMemorials(batch,'DETAIL').length,3);
 assert.ok(n>20);
 assert.equal(fillHallMemorials(batch,'BASE').length,0);
 const owner=readFileSync(new URL('../src/main-hall-blockout.js',import.meta.url),'utf8');
 assert.equal((owner.match(/fillHallMemorials\(memorials,tier\)/g)||[]).length,1);
});

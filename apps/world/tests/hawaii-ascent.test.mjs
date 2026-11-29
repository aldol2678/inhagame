import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FACILITIES} from '../src/campus-facilities.js';
import {campusNavGraph} from '../src/navigation/campus-navigation.js';
import {worldToMeters} from '../src/world-scale.js';
import {polygonOverlap} from '../src/polygon-collision.js';
import {HAWAII_PARK_DRESSING} from '../src/hawaii-park-geometry.js';

const {HAWAII_ASCENT, ascentSeeds, ascentPlinth, fillHawaiiAscent} = await import('../src/hawaii-ascent-geometry.js');
const {FacilityMeshBatch} = await import('../src/facility-mesh-batch.js');

test('central five and outer seven seeds leave the plaza within the park and away from existing routes',()=>{
 const p=HAWAII_ASCENT, f=FACILITIES.find(f=>f.id==='lmk_hawaii_park');
 const seeds=ascentSeeds(p);
 assert.equal(seeds.filter(s=>s.ring==='inner').length,5);
 assert.equal(seeds.filter(s=>s.ring==='outer').length,7);
 const graph=campusNavGraph();
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24, q={x:p.x+p.radius*Math.cos(a),z:p.z+p.radius*Math.sin(a)};
  assert.ok(polygonOverlap(q.x,q.z,f.rings[0]));
  const n=graph.nearestEdgePoint(q,{maxDistance:60});
  assert.ok(n&&Math.hypot(q.x-n.x,q.z-n.z)>4);
 }
 for(const s of seeds)assert.ok(Math.hypot(s.x-p.x,s.z-p.z)+s.width<p.radius);
 for(const prop of Object.values(HAWAII_PARK_DRESSING))assert.ok(Math.hypot(prop.x-p.x,prop.z-p.z)>p.radius+1.7);
 for(const [i,s] of seeds.entries())for(const t of seeds.slice(i+1))
  assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>Math.max(s.width,t.width)*1.25);
});

test('stylized plaza renders finite outward-facing seed geometry in a bounded material batch',()=>{
 const render=()=>{const b=new FacilityMeshBatch();fillHawaiiAscent(b);return b.groups;};
 const groups=render();
 assert.deepEqual(groups,render());
 assert.ok(groups.size<=6);
 const seed=groups.get(HAWAII_ASCENT.seedColor);
 assert.ok(seed.indices.length/3<=4500);
 assert.ok(seed.positions.length>12000);
 let maxY=0;
 for(const g of groups.values()){
  assert.ok(g.positions.every(Number.isFinite)&&g.normals.every(Number.isFinite));
  for(let i=1;i<g.positions.length;i+=3)maxY=Math.max(maxY,g.positions[i]);
  for(let i=0;i<g.normals.length;i+=3)assert.ok(Math.abs(Math.hypot(...g.normals.slice(i,i+3))-1)<1e-6);
 }
 assert.ok(worldToMeters(maxY-HAWAII_ASCENT.plinthTop)>10&&worldToMeters(maxY-HAWAII_ASCENT.plinthTop)<10.6);
 // The windings of the first seed triangles must face out, not into the sculpture.
 const s=ascentSeeds(HAWAII_ASCENT)[0];
 const [a,b,c]=[0,3,6].map(i=>seed.positions.slice(i,i+3));
 const [ux,uy,uz]=b.map((n,i)=>n-a[i]),[vx,vy,vz]=c.map((n,i)=>n-a[i]);
 const [x,,z]=b, nx=uy*vz-uz*vy, nz=ux*vy-uy*vx;
 assert.ok((x-s.x)*nx+(z-s.z)*nz>0);
});

test('landmark attaches only to the existing park renderer',()=>{
 const src=readFileSync(new URL('../src/facility-blockout.js',import.meta.url),'utf8');
 assert.match(src,/if\(f.id==='lmk_hawaii_park'\)\{[\s\S]*?fillHawaiiAscent\(batch\);[\s\S]*?return;/);
 assert.equal(src.match(/fillHawaiiAscent\(batch\)/g)?.length,1);
});

test('silhouette concentrates width at the foot and aligns the narrow stems',()=>{
 const seeds=ascentSeeds();
 const b=new FacilityMeshBatch();fillHawaiiAscent(b);
 const g=b.groups.get(HAWAII_ASCENT.seedColor);
 const per=g.positions.length/seeds.length;
 assert.equal(per%3,0);
 const v=(i)=>g.positions.slice(i,i+3);
 let dir;
 for(const [i,s] of seeds.entries()){
  const points=Array.from({length:per/3},(_,k)=>v(i*per+k*3));
  const bottom=Math.min(...points.map(p=>p[1])),top=Math.max(...points.map(p=>p[1]));
  const h=top-bottom;
  assert.ok(worldToMeters(h)>=9.2&&worldToMeters(h)<=10.6);
  assert.ok(worldToMeters(s.width*2)>=1.4&&worldToMeters(s.width*2)<=1.55);
  const tip=points.find(p=>p[1]===top);
  const d=[tip[0]-s.x,tip[2]-s.z],offset=Math.hypot(...d);
  assert.ok(offset/h>.17&&offset/h<.32);
  const n=d.map(x=>x/offset);if(dir)assert.ok(dir[0]*n[0]+dir[1]*n[1]>.995);else dir=n;
  const width=pts=>Math.max(...pts.map(q=>q[2]*n[0]-q[0]*n[1]))-Math.min(...pts.map(q=>q[2]*n[0]-q[0]*n[1]));
  assert.ok(width(points.filter(p=>p[1]>bottom+h*.31))<width(points.filter(p=>p[1]<bottom+h*.18))*.22);
 }
});

test('one raised stone plinth contains all seed feet and stays clear of the route',()=>{
 const outline=ascentPlinth(),p=HAWAII_ASCENT;
 const graph=campusNavGraph(),f=FACILITIES.find(f=>f.id==='lmk_hawaii_park');
 assert.equal(outline.length,8);
 assert.ok(p.plinthTop>.18&&p.plinthTop<.4);
 for(const q of outline){
  assert.ok(polygonOverlap(q.x,q.z,f.rings[0]));
  const n=graph.nearestEdgePoint(q,{maxDistance:60});
  assert.ok(n&&Math.hypot(q.x-n.x,q.z-n.z)>4);
 }
 for(const s of ascentSeeds())for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  assert.ok(polygonOverlap(s.x+Math.cos(a)*s.width,s.z+Math.sin(a)*s.width,outline));
 }
 const boxes=[],b={box:(...args)=>boxes.push(args),triangle(){},quad(){}};fillHawaiiAscent(b);
 assert.equal(boxes.length,1,'only the shared central marker uses a box');
});

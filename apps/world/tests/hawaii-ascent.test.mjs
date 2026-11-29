import './helpers/use-vendored-playcanvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FACILITIES} from '../src/campus-facilities.js';
import {campusNavGraph} from '../src/navigation/campus-navigation.js';
import {polygonOverlap} from '../src/polygon-collision.js';
import {HAWAII_PARK_DRESSING} from '../src/hawaii-park-geometry.js';

const {HAWAII_ASCENT, ascentSeeds, fillHawaiiAscent} = await import('../src/hawaii-ascent-geometry.js');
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
 for(const s of seeds)assert.ok(Math.hypot(s.x-p.x,s.z-p.z)+s.width+s.lean<p.radius);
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
 assert.equal(seed.indices.length/3,12*10*14);
 let maxY=0;
 for(const g of groups.values()){
  assert.ok(g.positions.every(Number.isFinite)&&g.normals.every(Number.isFinite));
  for(let i=1;i<g.positions.length;i+=3)maxY=Math.max(maxY,g.positions[i]);
  for(let i=0;i<g.normals.length;i+=3)assert.ok(Math.abs(Math.hypot(...g.normals.slice(i,i+3))-1)<1e-6);
 }
 assert.ok(maxY>6&&maxY<8);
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

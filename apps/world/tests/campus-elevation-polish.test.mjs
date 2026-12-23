import test from 'node:test';
import assert from 'node:assert/strict';
import {RELIEF_PATCHES,RELIEF_SPACING as step} from '../src/campus-relief-grid.js';
import {campusReliefHeight as height} from '../src/campus-relief.js';
import {HALL_LAWN_MEMORIALS,HALL_ROCKET_COLLIDER,fillHallMemorials} from '../src/main-hall-memorials.js';

const data=new Map();
const key=(i,j)=>i+','+j;
for(const {way,rows} of RELIEF_PATCHES)
 for(const [j,start,...cells] of rows)
  for(const [offset,y] of cells.entries())if(y)data.set(key(start+offset,j),{way,y:y/100});
const around=([i,j])=>[[i-1,j],[i+1,j],[i,j-1],[i,j+1]];
test('height polish reduces baked green-area roughness without moving the footprint or changing road grade',()=>{
 let count=0,rawRough=0,newRough=0;
 const check=new Set();
 for(const [address,{y,way}] of data){
  const [i,j]=address.split(',').map(Number);
  const h=height(i*step,j*step);
  if(Math.abs(h-y)>.001)count++;
  assert.ok(h>0 && Math.abs(h-y)<=.06500001,address);
  const ns=around([i,j]);
  const raw=ns.map(([x,z])=>{check.add(key(x,z));const n=data.get(key(x,z));return n?.way===way?n.y:y});
  const updated=ns.map(([x,z])=>data.get(key(x,z))?.way===way?height(x*step,z*step):h);
  rawRough+=(y-raw.reduce((a,b)=>a+b,0)/4)**2;
  newRough+=(h-updated.reduce((a,b)=>a+b,0)/4)**2;
 }
 assert.ok(count>100,'polish applied across the campus, not just one lawn');
 assert.ok(newRough<rawRough*.85,`roughness ${newRough}/${rawRough}`);
 for(const address of check)if(!data.has(address)){
  const [i,j]=address.split(',').map(Number);assert.equal(height(i*step,j*step),0,address);
 }
});
test('rocket plinth bottom reaches the lowest visible ground at the full rim while the top stays level',()=>{
 const [rocket]=HALL_LAWN_MEMORIALS;
 const calls=[]; const batch=new Proxy({},{get:(_,op)=>(...args)=>calls.push({op,args})});
 fillHallMemorials(batch,'BASE');
 const [,bottom,top,r,n]=calls.find(({op,args})=>op==='tube'&&args[3]===rocket.radius).args;
 assert.equal(r,rocket.radius);
 for(let s=0;s<360;s+=3){
  const a=s*Math.PI/180;
  const y=height(rocket.x+Math.cos(a)*r,rocket.z+Math.sin(a)*r)+.018;
  assert.ok(bottom[1]<=y-.025);
  assert.ok(top[1]>y);
 }
 assert.equal(n,HALL_ROCKET_COLLIDER.polygon.length);
 assert.equal(bottom[1],HALL_ROCKET_COLLIDER.minY);
});
test('rendered relief shares continuous vertex normals without lifting the physical surface',async()=>{
 const {campusReliefNormal:normal,forEachReliefTriangle}=await import('../src/campus-relief.js');
 assert.equal(typeof normal,'function');
 const seen=new Map(),unique=new Set();
 forEachReliefTriangle((_,...triangle)=>{
  for(const [x,y,z] of triangle){
   const n=normal(x,z),id=key(x,z);
   assert.ok(Math.abs(Math.hypot(...n)-1)<1e-10&&n[1]>.96);
   assert.equal(height(x,z),y);
   if(seen.has(id))assert.deepEqual(n,seen.get(id));
   else seen.set(id,n);
   if(Math.abs(n[0])+Math.abs(n[2])>1e-6)unique.add(id);
  }
 });
 assert.ok(unique.size>100);
});

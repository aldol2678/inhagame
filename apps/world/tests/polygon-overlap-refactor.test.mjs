import test from 'node:test';
import assert from 'node:assert/strict';
import { polygonOverlap } from '../src/polygon-collision.js';
import { legacyOverlap } from './fixtures/legacy-polygon-overlap.mjs';
import { campusOverlapCases } from './fixtures/polygon-overlap-cases.mjs';
import { hitsPondTrunk, POND_TRUNK_COLLIDERS } from '../src/roadview-layout.js';
test('allocation-free overlap agrees on every real campus footprint and exact contact case',()=>{
 const {polygons,cases}=campusOverlapCases();
 assert.ok(polygons>0);assert.ok(cases.length>=polygons*34);
 for(let i=0;i<cases.length;i++){const a=cases[i];assert.equal(polygonOverlap(...a),legacyOverlap(...a),'case '+i);}
});
test('overlap handles modified and reversed footprints without stale cached edges',()=>{
 const p=[{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:0,z:4}];
 const compare=()=>{for(let x=-1;x<7;x+=.25)for(let z=-1;z<7;z+=.25)for(const r of [0,.25,1])assert.equal(polygonOverlap(x,z,p,r),legacyOverlap(x,z,p,r));};
 compare();p[0].x=-2;p[0].z=-2;compare();p.reverse();compare();
 p.push({...p.at(-1)});compare();p.splice(1,1);compare();
});
test('empty, duplicate, invalid and sparse geometry keeps prior numeric/error outcomes',()=>{
 const a={x:0,z:0},b={x:1,z:0},c={x:0,z:1};
 for(const p of [[],[a],[a,a],[a,b,c],[a,{x:NaN,z:0},c],[a,{x:Infinity,z:1},c],[a,,c],null]){
   const capture=fn=>{try{return {value:fn(0,0,p,.1)}}catch(e){return {error:e.name,message:e.message}}};
   assert.deepEqual(capture(polygonOverlap),capture(legacyOverlap));
 }
});
test('the bounds only refuse what the edges refuse, also exactly at and just beyond the reach',()=>{
 const {cases}=campusOverlapCases(),polygons=[...new Set(cases.map(([,,polygon])=>polygon))];
 let near=0,hits=0;
 const agree=(x,z,p,r)=>{const expected=legacyOverlap(x,z,p,r);near++;hits+=expected;assert.equal(polygonOverlap(x,z,p,r),expected,`${x} ${z} ${r}`);};
 for(const p of polygons){
   const xs=p.map(v=>v.x),zs=p.map(v=>v.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
   for(const r of [0,.28,.6,1.5,-1])for(const step of [0,1e-12,1e-9,9e-7,1e-6,1.1e-6,1e-3]){
     // Straight off every corner, where the distance to the footprint is the distance to its bounds.
     for(const v of p){
       if(v.x===x0)for(const s of [-1,1])agree(x0-r+s*step,v.z,p,r);
       if(v.x===x1)for(const s of [-1,1])agree(x1+r+s*step,v.z,p,r);
       if(v.z===z0)for(const s of [-1,1])agree(v.x,z0-r+s*step,p,r);
       if(v.z===z1)for(const s of [-1,1])agree(v.x,z1+r+s*step,p,r);
     }
   }
 }
 assert.ok(hits>1000&&near-hits>1000,'both answers are compared');
 const square=[{x:0,z:0},{x:4,z:0},{x:4,z:4},{x:0,z:4}];
 for(const odd of [NaN,Infinity,-Infinity])for(const args of [[odd,1,square,.3],[1,odd,square,.3],[1,1,square,odd],[9,9,square,odd]])
   assert.equal(polygonOverlap(...args),legacyOverlap(...args),String(args));
});
test('the bounds of all pond trunks refuse only what every single trunk refuses',()=>{
 // One trunk after the other, as it was asked before.
 const oneByOne=(from,to,clearance)=>{
   const dx=to.x-from.x,dz=to.z-from.z,lengthSq=dx*dx+dz*dz;
   return POND_TRUNK_COLLIDERS.some(({center,radius})=>{
     const reach=radius+clearance;
     if(center.x<Math.min(from.x,to.x)-reach||center.x>Math.max(from.x,to.x)+reach||
        center.z<Math.min(from.z,to.z)-reach||center.z>Math.max(from.z,to.z)+reach)return false;
     const t=lengthSq?Math.max(0,Math.min(1,((center.x-from.x)*dx+(center.z-from.z)*dz)/lengthSq)):0;
     return Math.hypot(from.x+t*dx-center.x,from.z+t*dz-center.z)<reach;
   });
 };
 let asked=0,hits=0,seed=7;
 const agree=(from,to,clearance)=>{const expected=oneByOne(from,to,clearance);asked++;hits+=expected;assert.equal(hitsPondTrunk(from,to,clearance),expected,JSON.stringify([from,to,clearance]));};
 const random=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
 for(const {center,radius}of POND_TRUNK_COLLIDERS)for(const clearance of [0,.28,.65])
   for(const [u,v]of [[1,0],[-1,0],[0,1],[0,-1]])for(const off of [-.01,-1e-12,0,1e-12,.01]){
     const p={x:center.x+u*(radius+clearance+off),z:center.z+v*(radius+clearance+off)};
     agree(p,p,clearance);
     agree(p,{x:p.x+u*40,z:p.z+v*40},clearance);                                     // leading away
     agree({x:p.x-v*9,z:p.z+u*9},{x:p.x+v*9,z:p.z-u*9},clearance);                   // passing by
   }
 for(let i=0;i<6000;i++){
   const from={x:-190+random()*510,z:-190+random()*440},long=random()<.5?0:random()*60,turn=random()*Math.PI*2;
   agree(from,{x:from.x+long*Math.cos(turn),z:from.z+long*Math.sin(turn)},[0,.28,.65][i%3]);
 }
 for(const odd of [NaN,Infinity,-Infinity])agree({x:odd,z:0},{x:0,z:odd},.65);
 assert.ok(hits>500&&asked-hits>5000,`${hits} of ${asked}`);
});

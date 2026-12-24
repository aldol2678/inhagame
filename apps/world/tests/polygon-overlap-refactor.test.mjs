import test from 'node:test';
import assert from 'node:assert/strict';
import { polygonOverlap } from '../src/polygon-collision.js';
import { legacyOverlap } from './fixtures/legacy-polygon-overlap.mjs';
import { campusOverlapCases } from './fixtures/polygon-overlap-cases.mjs';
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

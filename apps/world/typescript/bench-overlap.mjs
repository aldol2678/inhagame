import {polygonOverlap} from '../src/polygon-collision.js';
import {legacyOverlap} from '../tests/fixtures/legacy-polygon-overlap.mjs';
import {campusOverlapCases} from '../tests/fixtures/polygon-overlap-cases.mjs';
const {polygons,cases}=campusOverlapCases();const golden=new Uint8Array(cases.length),got=new Uint8Array(cases.length);
const run=(fn,out)=>{for(let i=0;i<cases.length;i++){const [x,z,p,r]=cases[i];out[i]=+fn(x,z,p,r);}};
run(legacyOverlap,golden);run(polygonOverlap,got);
const mismatches=got.reduce((n,x,i)=>n+(x!==golden[i]),0);if(mismatches)throw Error('collision mismatch '+mismatches);
for(let i=0;i<5;i++){run(legacyOverlap,golden);run(polygonOverlap,got);}
const timings={base:[],candidate:[]};
for(let i=0;i<30;i++)for(const [name,fn,arr] of (i%2? [['candidate',polygonOverlap,got],['base',legacyOverlap,golden]]:[['base',legacyOverlap,golden],['candidate',polygonOverlap,got]])){
 const t=performance.now();run(fn,arr);timings[name].push(performance.now()-t);
}
const stats=Object.fromEntries(Object.entries(timings).map(([k,v])=>{v.sort((a,b)=>a-b);return [k,{p50:v[15],p95:v[28],samples:v}]}));
console.log(JSON.stringify({node:process.version,polygons,queries:cases.length,mismatches,stats},null,2));

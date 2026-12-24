import { OBSTACLES } from '../../src/campus-layout.js';
export function campusOverlapCases() {
 const polys=OBSTACLES.filter(o=>o.polygon).map(o=>o.polygon),cases=[];
 let seed=51937;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(const p of polys){
   const xs=p.map(v=>v.x),zs=p.map(v=>v.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
   for(let j=0;j<30;j++)cases.push([x0-3+rnd()*(x1-x0+6),z0-3+rnd()*(z1-z0+6),p,[0,.28,.6,1.5][j%4]]);
   const a=p[0],b=p[1];
   for(const [x,z] of [[a.x,a.z],[(a.x+b.x)/2,(a.z+b.z)/2]])for(const r of [0,.28])cases.push([x,z,p,r]);
   const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
   if(l)for(const sign of [-1,1]){
     const x=(a.x+b.x)/2+sign*dz/l*.5,z=(a.z+b.z)/2-sign*dx/l*.5;
     const tx=dx/l,tz=dz/l,u=Math.max(0,Math.min(l,(x-a.x)*tx+(z-a.z)*tz));
     cases.push([x,z,p,Math.hypot(x-a.x-u*tx,z-a.z-u*tz)]);
   }
 }
 return {polygons:polys.length,cases};
}

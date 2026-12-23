// The two photographed viewing angles establish the shared lean, not its compass
// bearing. Preserve the reviewed lawn position and keep the heading illustrative.
import { metersToWorld } from './world-scale.js';

const REFERENCE_HEIGHT_M=10,REFERENCE_DIAMETER_M=1.5;

export const HAWAII_ASCENT=Object.freeze({
 x:-42.8,z:-23.3,radius:5.8,angle:-.48,stemHeading:.92,plinthTop:.26,seedColor:'#e1e3df'
});

export function ascentSeeds(park=HAWAII_ASCENT) {
 return [
  {ring:'inner',r:1.49,count:5,offset:.16,h:[.99,1.03,1.01,1.04,1],w:.98},
  {ring:'outer',r:3.48,count:7,offset:0,h:[.94,.98,1.01,.95,1,.97,.93],w:1}
 ].flatMap(({ring,r,count,offset,h,w})=>Array.from({length:count},(_,i)=>{
  const a=park.angle+offset+i*2*Math.PI/count;
  const height=metersToWorld(REFERENCE_HEIGHT_M)*h[i],width=metersToWorld(REFERENCE_DIAMETER_M)*w/2;
  return {ring,x:park.x+Math.cos(a)*r,z:park.z+Math.sin(a)*r,heading:park.stemHeading,
   height,width,lean:height*(ring==='inner'?.23:.245)};
 }));
}

// Long straight edges, clipped corners, and a subtle inset on the very top edge.
export function ascentPlinth(park=HAWAII_ASCENT,inset=0) {
 const w=4.57-inset,d=4.14-inset,k=.58,c=Math.cos(park.angle),s=Math.sin(park.angle);
 return [[-w+k,-d],[w-k,-d],[w,-d+k],[w,d-k],[w-k,d],[-w+k,d],[-w,d-k],[-w,-d+k]]
  .map(([u,v])=>({x:park.x+u*c-v*s,z:park.z+u*s+v*c}));
}

// Rounded base below 15% of total height; the narrow stem occupies the rest.
const profile=[
 [0,0],[.018,.64],[.045,.94],[.073,1],[.104,.89],[.139,.65],[.177,.34],
 [.223,.19],[.29,.15],[.49,.12],[.74,.095],[.996,.064],[1,0]
];

function fillSeed(batch,color,s,y) {
 const sides=16,c=Math.cos(s.heading),z=Math.sin(s.heading);
 const ring=profile.map(([h,r],i)=>Array.from({length:sides},(_,j)=>{
  const phi=j*2*Math.PI/sides+s.heading,dx=Math.cos(phi),dz=Math.sin(phi);
  const [h0,r0]=profile[Math.max(0,i-1)],[h1,r1]=profile[Math.min(profile.length-1,i+1)];
  const k=(r1-r0)*s.width/((h1-h0)*s.height);
  const dy=-k-s.lean/s.height*(dx*c+dz*z),ln=Math.hypot(1,dy);
  return {
   p:[s.x+c*s.lean*h+dx*s.width*r,y+h*s.height,s.z+z*s.lean*h+dz*s.width*r],
   n:r===0?[0,i===0?-1:1,0]:[dx/ln,dy/ln,dz/ln]
  };
 }));
 const tri=(a,b,c)=>batch.triangle(color,a.p,b.p,c.p,[a.n,b.n,c.n]);
 for(let i=1;i<ring.length;i++)for(let j=0;j<sides;j++){
  const k=(j+1)%sides,a=ring[i-1][j],b=ring[i-1][k],c=ring[i][k],d=ring[i][j];
  if(i>1)tri(a,c,b);
  if(i<ring.length-1)tri(a,d,c);
 }
}

export function fillHawaiiAscent(batch) {
 const p=HAWAII_ASCENT,outer=ascentPlinth(p),inset=ascentPlinth(p,.045),y=p.plinthTop;
 const at=(q,h)=>[q.x,h,q.z],hub=[p.x,y,p.z];
 for(let i=0;i<outer.length;i++){
  const j=(i+1)%outer.length,a=outer[i],b=outer[j],c=inset[i],d=inset[j];
  batch.quad('#a7aaa2',at(a,.035),at(a,y-.045),at(b,y-.045),at(b,.035));
  batch.quad('#c1bfb1',at(a,y-.045),at(c,y),at(d,y),at(b,y-.045));
  batch.triangle('#d7d3c7',hub,at(d,y),at(c,y));
 }
 batch.box('#41484b',[p.x,y+.105,p.z],[.97,.21,.86],p.angle*180/Math.PI);
 for(const s of ascentSeeds(p))fillSeed(batch,p.seedColor,s,y);
}

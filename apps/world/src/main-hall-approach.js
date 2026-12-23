import { stairTreadHeight } from './stair-profile.js';
import { HALL_FRONT } from './basic-campus.js';

// Photo-based arrangement, not surveyed dimensions. Preserve the entrance elevation
// and use the existing facade and cross lane rather than moving the building.
const { a, along, inward, length } = HALL_FRONT;
const frame = {
  length,
  yaw: -Math.atan2(along.z, along.x) * 180 / Math.PI,
  at(u, out) { return { x: a.x + along.x*u - inward.x*out, z: a.z + along.z*u - inward.z*out }; },
  local(p) { const x=p.x-a.x, z=p.z-a.z; return { u:x*along.x+z*along.z, out:-x*inward.x-z*inward.z }; }
};
export const MAIN_HALL_APPROACH = Object.freeze({
  frame, height:1.35, steps:15, landing:1.45, run:5.1, bankExtent:14.7
});
const H=MAIN_HALL_APPROACH;
export const HALL_STAIR_FLIGHTS=Object.freeze([
  Object.freeze({id:'library-side',u:-9.4,width:7.2}),
  Object.freeze({id:'opposite-side',u:9.6,width:6.8})
]);
export const HALL_TERRACE_PROFILE=Object.freeze([
  [0,H.height],[H.landing,H.height],[2.06,.86],[3.16,.86],[3.86,.43],[4.8,.43],[5.52,0],[H.landing+H.run,0]
].map(Object.freeze));
export const HALL_FOUNDATION_HEIGHT=H.height-.20;
export const hallPoint=(u,out)=>frame.at(length/2+u,out);
export function hallApproachHeight(x,z){
  const q=frame.local({x,z}),u=q.u-length/2,v=Math.max(0,q.out);
  if(q.out< -1e-8||v>H.landing+H.run+1e-8||Math.abs(u)>H.bankExtent+1e-8)return 0;
  const [left,right]=HALL_STAIR_FLIGHTS;
  if(v>H.landing && HALL_STAIR_FLIGHTS.some(f=>Math.abs(u-f.u)<=f.width/2+1e-8))return stairTreadHeight(H,v);
  const i=HALL_TERRACE_PROFILE.findIndex(([w],i)=>i>0&&v<=w+1e-8);
  if(i<1)return 0;
  const [[v0,y0],[v1,y1]]=HALL_TERRACE_PROFILE.slice(i-1,i+1);
  const d=Math.min(1,(v-v0)/(v1-v0));
  const outer=Math.abs((u<0?left.u-left.width/2:right.u+right.width/2));
  if(Math.abs(u)<=outer)return y0+(y1-y0)*d;
  const r=Math.min(1,(Math.abs(u)-outer)/(H.bankExtent-outer));
  // Matches the split from the near outer to the far inner vertex in the rendered bevel.
  return r+d<=1 ? y0*(1-r-d)+y1*d : y1*(1-r);
}

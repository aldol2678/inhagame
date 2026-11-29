// Photo-informed, illustrative dressing. Positions are fitted inside the
// existing park lawn near its approach; they are not survey coordinates.
import {roadviewGroundHeight} from './roadview-layout.js';
import {streetSign} from './street-sign-layout.js';
import {roadSegment} from './campus-road-layout.js';
import {FLAT_GROUND_Y as G} from './flat-ground-surface.js';

export const HAWAII_PARK_DRESSING=Object.freeze({
  stone:Object.freeze({x:-58.4,z:-29.4}),
  planter:Object.freeze({x:-51.6,z:-30.1})
});

export function fillHawaiiParkDressing(batch){
  const {stone,planter}=HAWAII_PARK_DRESSING;
  // Aim the lettering toward the existing approach on the southwest edge.
  const yaw=-146*Math.PI/180,n={x:Math.sin(yaw),z:Math.cos(yaw)};
  const ground=roadviewGroundHeight(stone.x,stone.z)+.035;
  batch.box('#8c8b83',[stone.x,ground+.27,stone.z],[2.12,.54,.66],-146);
  batch.box('#666d69',[stone.x,ground+.735,stone.z],[1.77,.39,.49],-146);
  const sign=streetSign({id:'hawaii_park_field_sign',label:'하와이-인하 공원',
    center:{x:stone.x+n.x*.253,z:stone.z+n.z*.253},outward:n,width:1.64,
    bottom:ground+.63,top:ground+.85});

  const y=roadviewGroundHeight(planter.x,planter.z)+.04;
  const ring=(i,r,h)=>[planter.x+Math.cos(i*Math.PI/8)*r,y+h,planter.z+Math.sin(i*Math.PI/8)*r];
  for(let i=0;i<16;i++){
    const j=i+1;
    batch.quad('#a19d8e',ring(i,1.60,0),ring(i,1.60,.31),ring(j,1.60,.31),ring(j,1.60,0));
    batch.quad('#c0baaa',ring(i,1.60,.31),ring(i,1.37,.31),ring(j,1.37,.31),ring(j,1.60,.31));
    batch.quad('#8d8674',ring(j,1.37,.22),ring(j,1.37,.31),ring(i,1.37,.31),ring(i,1.37,.22));
    batch.triangle('#686c48',[planter.x,y+.22,planter.z],ring(j,1.37,.22),ring(i,1.37,.22));
  }
  for(const [dx,dz,h] of [[-.62,.20,.18],[-.24,-.47,.21],[.14,.39,.20],[.55,-.28,.23],[.68,.32,.15]]){
    batch.crown('#798858',[planter.x+dx,y+.24+h*.45,planter.z+dz],[.55,h,.53]);
  }
  return [sign];
}

// Roadview cues placed on the existing three-arm junction east of the park.
// These are visual marks, not a change to routes, right of way or height.
const northArm=roadSegment(481241685,4),lawArm=roadSegment(1098491075,0);
const corner=northArm.frame;
const curbPoint=(t,delta=0)=>Object.freeze(corner.at(
  -.23+5.9*t,2.35+.24*t*t*t+.11*(1-t)**4+delta));

export const HAWAII_JUNCTION=Object.freeze({
  pedestrianLawn:'site_218220046',
  arms:Object.freeze([
    {segment:northArm,u:2.10,length:1.32,tint:false},
    {segment:lawArm,u:2.42,length:1.15,tint:true}
  ].map(Object.freeze)),
  curb:Object.freeze(Array.from({length:11},(_,i)=>Object.freeze({
    inner:curbPoint(i/10),outer:curbPoint(i/10,.16)
  }))),
  shrubs:Object.freeze([
    [.30,3.13,.74,.28],[1.05,3.28,.91,.37],[1.82,3.21,.59,.25],
    [3.23,3.27,.78,.34],[4.05,3.38,1.00,.44],[4.91,3.29,.64,.28]
  ].map(([u,v,w,h],i)=>Object.freeze({
    ...corner.at(u,v),w,h,d:w*(i%2?.78:.91)
  })))
});

export function fillHawaiiJunction(batch){
  const surface=(q,y)=>[q.x,y,q.z];
  for(const {segment,u,length,tint} of HAWAII_JUNCTION.arms){
    const {frame:f,road:r}=segment,lanes=tint?6:8,stripeArea=r.width-.42;
    for(let i=0;i<lanes;i++){
      const width=stripeArea/lanes,v0=-stripeArea*.5+(i+.19)*width,v1=v0+.62*width;
      const u0=u-length*.5,u1=u+length*.5;
      const p=(x,z)=>surface(f.at(x,z),G.DETAIL);
      batch.quad(tint&&i%2===0?'#d5b569':'#e6e4d3',p(u0,v0),p(u0,v1),p(u1,v1),p(u1,v0));
    }
  }
  const {curb,shrubs}=HAWAII_JUNCTION;
  const y=G.DETAIL;
  for(let i=1;i<curb.length;i++){
    const a=curb[i-1],b=curb[i];
    batch.quad(i%3===0?'#bfb9a7':'#cbc8b8',surface(a.inner,y),surface(a.outer,y),
      surface(b.outer,y),surface(b.inner,y));
  }
  for(const [i,{x,z,w,h,d}] of shrubs.entries()){
    batch.crown(['#617449','#71834d','#637449'][i%3],
      [x,roadviewGroundHeight(x,z)+h*.49,z],[w,h,d]);
  }
  return batch;
}

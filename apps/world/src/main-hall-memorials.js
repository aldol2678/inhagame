// Rocket: satellite-visible round plinth, corroborated by brochure landmark 11.
// Capsule: approximate turf-side edge of the curved forecourt from field photos
// pp.4,15–16, not a surveyed position. Both use the Jeongseok-side lawn.
import {HALL_FRONT} from './basic-campus.js';
import {geoToWorld} from './geo-coordinates.js';
import {campusReliefHeight} from './campus-relief.js';

export const HALL_MEMORIAL_LAWN_ID='site_218215618';
const rocket=Object.freeze({id:'hall_ita7cr',...geoToWorld(37.449398,126.653307),radius:1.45});
// Nudge 24 cm into the game's simplified lawn boundary so the full stone sits on grass.
const capsulePin=geoToWorld(37.44917,126.65317);
const capsule=Object.freeze({id:'hall_time_capsule',x:capsulePin.x+.12,z:capsulePin.z,radius:.46});
export const HALL_LAWN_MEMORIALS=Object.freeze([rocket,capsule]);
const {along,inward}=HALL_FRONT;
const ground=p=>campusReliefHeight(p.x,p.z)+.018;
const baseHeight=.53;
const pedestalSides=24;
function foundationBottom(p,margin){
 const y=ground(p),r=p.radius;
 let low=y;
 for(const fraction of [.5,1])for(let i=0;i<48;i++){
  const a=i/48*Math.PI*2;
  low=Math.min(low,ground({x:p.x+fraction*r*Math.cos(a),z:p.z+fraction*r*Math.sin(a)}));
 }
 return low-margin;
}
const rocketBottom=foundationBottom(rocket,.11),capsuleBottom=foundationBottom(capsule,.05);
export const HALL_ROCKET_COLLIDER=Object.freeze({
 id:rocket.id,minY:rocketBottom,maxY:ground(rocket)+baseHeight,
 polygon:Object.freeze(Array.from({length:pedestalSides},(_,i)=>{
  const a=i/pedestalSides*Math.PI*2;
  return Object.freeze({x:rocket.x+Math.cos(a)*rocket.radius,z:rocket.z+Math.sin(a)*rocket.radius});
 }))
});
const shaft='#edece6',red='#ad3b2e',steel='#343c41',stone='#777e80',trim='#abadab';
const pt=(p, t, n, u, y, v)=>[p.x+t.x*u+n.x*v,y,p.z+t.z*u+n.z*v];
const lawnRight=along; // faces out toward the front crosswalk
const yaw=t=>-Math.atan2(t.z,t.x)*180/Math.PI;
const line=(batch,color,point,a,b,r=.025,n=6)=>batch.tube(color,point(...a),point(...b),r,n);
const box=(batch,color,point,u,y,v,w,h,d,t)=>batch.box(color,point(u,y,v),[w,h,d],yaw(t));

function rocketBase(batch) {
 const y=ground(rocket),r=rocket.radius;
 batch.tube(stone,[rocket.x,rocketBottom,rocket.z],[rocket.x,y+.10,rocket.z],r,pedestalSides);
 batch.tube(trim,[rocket.x,y+.08,rocket.z],[rocket.x,y+baseHeight,rocket.z],r-.14,pedestalSides);
 const p=(u,h,v)=>pt(rocket,lawnRight,inward,u,y+h,v);
 const base=[-.41,.67,-.04],mid=[.06,1.71,-.04],top=[.49,2.68,-.04],tip=[.59,2.9,-.04];
 box(batch,steel,p,0,.56,0,1.55,.06,.6,lawnRight);
 line(batch,red,p,base,[-.27,.99,-.04],.092,8);
 line(batch,shaft,p,[-.27,.99,-.04],mid,.082,8);
 line(batch,red,p,mid,[.15,1.92,-.04],.082,8);
 line(batch,shaft,p,[.15,1.92,-.04],top,.071,8);
 line(batch,red,p,top,tip,.036,8);
 for(const dir of [-1,1]){
  line(batch,steel,p,[-.52,.63,dir*.10],[.38,2.53,dir*.10],.031);
  line(batch,steel,p,[.48,.57,dir*.34],[.08,1.88,dir*.10],.022);
  const f0=p(-.44,.73,-.04),f1=p(-.31,1,-.04),out=p(-.57,.73,-.04+dir*.22);
  batch.triangle(red,f0,f1,out);batch.triangle(red,out,f1,f0);
 }
 for(let i=0;i<8;i++){
  const k=i/8;
  line(batch,steel,p,[-.52+k*.9,.63+k*1.90,-.10],[-.52+(k+.125)*.9,.63+(k+.125)*1.90,.10],.02);
 }
}

function slopedPlaque(batch,point,{label,w,v,y,depth,back,rise,color}){
 const p=(u,t,dy=0)=>point(u,y+t*rise+dy,v+t*depth);
 // Width axis followed by increasing depth gives the underside here.
 batch.quad(color,p(-w/2,0),p(-w/2,1),p(w/2,1),p(w/2,0));
 batch.quad(back,p(-w/2,0,-.05),p(-w/2,0),p(w/2,0),p(w/2,0,-.05));
 batch.quad(back,p(-w/2,0,-.05),p(-w/2,1,-.05-rise),p(-w/2,1),p(-w/2,0));
 batch.quad(back,p(w/2,0),p(w/2,1),p(w/2,1,-.05-rise),p(w/2,0,-.05));
 return {label,corners:[p(-w*.44,.25,.005),p(w*.44,.25,.005),p(w*.44,.78,.005),p(-w*.44,.78,.005)]};
}
export function fillHallMemorials(batch,tier){
 if(tier==='BASE'){rocketBase(batch);return [];}
 if(tier!=='DETAIL')return [];
 const rp=(u,y,v)=>pt(rocket,lawnRight,inward,u,ground(rocket)+y,v);
 const cp=(u,y,v)=>pt(capsule,lawnRight,inward,u,ground(capsule)+y,v);
 const capsuleDepth=ground(capsule)+.086-capsuleBottom;
 box(batch,stone,cp,0,.086-capsuleDepth/2,0,.70,capsuleDepth,.54,lawnRight);
 const signs=[
  slopedPlaque(batch,rp,{label:'ITA-7CR 로켓',w:.55,v:-.88,y:.58,depth:.26,rise:.10,color:'#3f6b5b',back:trim}),
  slopedPlaque(batch,cp,{label:'50주년 타임캡슐',w:.68,v:-.24,y:.102,depth:.47,rise:.06,color:'#777f83',back:stone})
 ];
 return signs;
}

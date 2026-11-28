// Field PDF pp.12–19: relative placement, silhouette and labels. No surveyed
// coordinates. The two lawn anchors are at the entrance-side edge of the
// southeast lawn (OSM 218221011); the panel is on the facade's left return.
import {BUILDINGS,HALL_FRONT} from './basic-campus.js';
import {HALL_FOUNDATION_HEIGHT} from './main-hall-approach.js';
import {campusReliefHeight} from './campus-relief.js';

const rocket=Object.freeze({id:'hall_ita7cr',x:56,z:-21,radius:1.45});
const capsule=Object.freeze({id:'hall_time_capsule',x:59,z:-19,radius:.46});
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
const [a,b]=BUILDINGS[0].vertices.slice(2,4);
const wallLength=Math.hypot(a.x-b.x,a.z-b.z);
const tangent=Object.freeze({x:(b.x-a.x)/wallLength,z:(b.z-a.z)/wallLength});
export const HALL_FOUNDING_WALL=Object.freeze({
 x:(a.x+b.x)/2,z:(a.z+b.z)/2,
 normal:Object.freeze({x:tangent.z,z:-tangent.x}),tangent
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
const wall=(u,y,v)=>pt(HALL_FOUNDING_WALL,tangent,HALL_FOUNDING_WALL.normal,u,HALL_FOUNDATION_HEIGHT+y,v);
// Gear, steel ring, rotor, anchor, ladle and hammer. Stylized linear metalwork,
// not a texture projection of the copyrighted photo.
function wallRelief(batch) {
 const metal='#42494a',patina='#526863',v=.075;
 const path=(pts,color=metal,r=.018)=>pts.slice(1).forEach(([x,y],i)=>line(batch,color,wall,[...pts[i],v],[x,y,v],r));
 const ring=(u,y,r,sides=14,color=metal)=>path(Array.from({length:sides+1},(_,i)=>{
  const a=i/sides*Math.PI*2;return[u+r*Math.cos(a),y+r*Math.sin(a)];
 }),color);
 line(batch,metal,wall,[.02,1.38,v],[.02,3.24,v],.024);
 // 1 gear and 2 ring
 path(Array.from({length:37},(_,i)=>{const a=i/36*Math.PI*2,r=i%4===0||i%4===3?.205:.175;return[-.16+r*Math.cos(a),2.95+r*Math.sin(a)];}));
 ring(-.16,2.95,.10);ring(.19,3.02,.119,18,patina);
 // 3 rotor
 ring(.16,2.53,.23,16);
 for(let i=0;i<5;i++){
  const a=i/5*Math.PI*2;path([[.16,2.53],[.16+.22*Math.cos(a),2.53+.22*Math.sin(a)]]);
 }
 // 4 anchor, 5 ladle, 6 prospecting hammer
 ring(-.19,2.5,.053);path([[-.19,2.45],[-.19,2.12],[-.29,2.18],[-.33,2.28]]);
 path([[-.19,2.12],[-.07,2.17],[-.055,2.27]]);path([[-.28,2.35],[-.1,2.35]]);
 path([[-.33,1.86],[-.24,1.63],[-.10,1.57],[.01,1.72],[.035,1.85],[-.33,1.86]],patina);
 path([[-.31,1.83],[-.18,2.02],[-.07,1.84]],patina);
 path([[.13,1.55],[.27,1.99],[.15,2.06],[.32,2.01],[.34,1.91]],metal,.027);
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
 wallRelief(batch);
 box(batch,'#686761',wall,0,1.04,.044,.81,.22,.07,tangent);
 // Winding of text matches the outward wall normal.
 return [...signs,{label:'최초 6개 학과 조형물',corners:[
  wall(-.374,.962,.085),wall(.374,.962,.085),wall(.374,1.118,.085),wall(-.374,1.118,.085)
 ]}];
}

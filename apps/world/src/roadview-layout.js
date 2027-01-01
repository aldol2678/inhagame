import { stairTreadHeight } from './stair-profile.js';
// Public QA: OSM footprint/centerline facts and existing game navigation anchors only. Neutral generated presentation; no image-derived facades or measured visual dressing.
import { FACILITIES } from './campus-facilities.js';
import { hallApproachHeight, MAIN_HALL_APPROACH } from './main-hall-approach.js';
import { campusReliefHeight } from './campus-relief.js';
import { BUILDINGS } from './basic-campus.js';
import { GATE_FRAME } from './main-gate-frame.js';
import { mainGateProductionStructure } from './editor/main-gate-production.js';
import { northApproachHeight } from './north-campus-layout.js';
import { polygonOverlap } from './polygon-collision.js';
import { getCanonicalLandmark, projectPolygon } from './reality-adapter.js';
import { FACILITY_COLLIDERS } from './campus-facilities.js';
import { gazeboGroundHeight, GAZEBO_COLLIDERS, GAZEBO } from './landmark-detail-layout.js';
import { roadTreeClear } from './campus-road-layout.js';
import { libraryGardenGroundHeight } from './library-garden-layout.js';
import { stadiumGroundHeight } from './stadium-stands-layout.js';
import { LIBRARY_ENTRY_HEIGHT, LIBRARY_FRONT_STAIR, libraryRouteGroundHeight } from './library-route-layout.js';
import { biryongGroundHeight } from './biryong/biryong-layout.js';

export function edgeFrame(ring,index) {
  const a=ring[index],b=ring[(index+1)%ring.length],length=Math.hypot(b.x-a.x,b.z-a.z);
  const tx=(b.x-a.x)/length,tz=(b.z-a.z)/length;
  const area=ring.reduce((sum,p,i)=>sum+p.x*ring[(i+1)%ring.length].z-ring[(i+1)%ring.length].x*p.z,0);
  const nx=area>0?tz:-tz,nz=area>0?-tx:tx;
  return {length,yaw:-Math.atan2(tz,tx)*180/Math.PI,
    at:(u,out)=>({x:a.x+tx*u+nx*out,z:a.z+tz*u+nz*out}),
    local:p=>({u:(p.x-a.x)*tx+(p.z-a.z)*tz,out:(p.x-a.x)*nx+(p.z-a.z)*nz})};
}
export const POND_RING=projectPolygon(getCanonicalLandmark('lmk_inkyung_pond').polygon);
export const POND_TREE_SEATING=Object.freeze({edge:1,us:Object.freeze([6,15,24,33]),out:3.2,slabs:8,
  ringRadius:.65,slabY:.48,slabSize:Object.freeze([.5,.1,.4]),clearance:1.2});
export function pondSeatTrees(){
  const f=edgeFrame(POND_RING,POND_TREE_SEATING.edge);
  return POND_TREE_SEATING.us.map((u,index)=>({index,u,center:f.at(u,POND_TREE_SEATING.out)}))
    .filter(t=>!FACILITY_COLLIDERS.some(c=>polygonOverlap(t.center.x,t.center.z,c.polygon,POND_TREE_SEATING.clearance)));
}
export function pondBankTrees(){
  const result=[];
  for(let i=3;i<POND_RING.length;i++){
    const f=edgeFrame(POND_RING,i);
    for(let u=2;u<f.length;u+=5.8){
      const p=f.at(u,4.4+Math.sin(i+u)*.6);
      if(Math.hypot(p.x-GAZEBO.center.x,p.z-GAZEBO.center.z)<6||!roadTreeClear(p,2.2)||
        [...FACILITY_COLLIDERS,...BUILDINGS.map(b=>({polygon:b.vertices}))].some(c=>polygonOverlap(p.x,p.z,c.polygon,2.2)))continue;
      if(result.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<4))continue;
      result.push({...p,willow:i%3===0});
    }
  }
  // 2026-10-01 field visit: the pond reads strongly through one oversized
  // willow silhouette near the gazebo. Keep every tree at its existing safe
  // generated position; only tag the nearest already-valid tree for presentation.
  const hero=result.reduce((best,p)=>{
    const distance=Math.hypot(p.x-GAZEBO.center.x,p.z-GAZEBO.center.z);
    return !best||distance<best.distance?{p,distance}:best;
  },null);
  if(hero){hero.p.heroWillow=true;hero.p.willow=true;}
  return result;
}
// Shared by the rendered trunk, player collision, and NPC navigation. Leaves
// and decorative hanging lobes do not participate in collision.
export const pondTrunkShape = (p, seat = false) => ({
  radius: seat ? .13 : .18, height: (p.heroWillow ? 5.8 : seat ? 3.4 : 4.3) - .6
});
export function pondTrunkCollider(center, seat, index) {
  const { radius, height } = pondTrunkShape(center, seat);
  return { id: `inkyung_trunk_${seat ? 'seat' : 'bank'}_${index}`, center, radius, minY: 0, maxY: height,
    polygon: Array.from({length: 12}, (_, i) => {
      const angle = i * Math.PI / 6;
      return { x: center.x + radius * Math.cos(angle), z: center.z + radius * Math.sin(angle) };
    })
  };
}
export const POND_TRUNK_COLLIDERS = Object.freeze([
  ...pondSeatTrees().map(({center,index}) => pondTrunkCollider(center,true,index)),
  ...pondBankTrees().map((center,index) => pondTrunkCollider(center,false,index))
]);
// All trunks stand around the pond, but the whole campus asks: the same test as for each
// trunk below, once for all of them.
const TRUNKS=POND_TRUNK_COLLIDERS.reduce((all,{center,radius})=>({
  minX:Math.min(all.minX,center.x),maxX:Math.max(all.maxX,center.x),
  minZ:Math.min(all.minZ,center.z),maxZ:Math.max(all.maxZ,center.z),radius:Math.max(all.radius,radius)
}),{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity,radius:0});
// Use continuous segment distance so even short grazing crossings are rejected.
export function hitsPondTrunk(from, to = from, clearance = 0) {
  const reachOfAll=TRUNKS.radius+clearance;
  if(TRUNKS.maxX<Math.min(from.x,to.x)-reachOfAll || TRUNKS.minX>Math.max(from.x,to.x)+reachOfAll ||
     TRUNKS.maxZ<Math.min(from.z,to.z)-reachOfAll || TRUNKS.minZ>Math.max(from.z,to.z)+reachOfAll) return false;
  const dx=to.x-from.x, dz=to.z-from.z, lengthSq=dx*dx+dz*dz;
  return POND_TRUNK_COLLIDERS.some(({center,radius}) => {
    const reach=radius+clearance;
    if(center.x<Math.min(from.x,to.x)-reach || center.x>Math.max(from.x,to.x)+reach ||
       center.z<Math.min(from.z,to.z)-reach || center.z>Math.max(from.z,to.z)+reach) return false;
    const t=lengthSq ? Math.max(0,Math.min(1,((center.x-from.x)*dx+(center.z-from.z)*dz)/lengthSq)) : 0;
    return Math.hypot(from.x+t*dx-center.x,from.z+t*dz-center.z)<reach;
  });
}
export function pondPromenadeCells(){
  const f=edgeFrame(POND_RING,1),cells=[];
  for(let u=-.5;u<f.length+1;u+=.5)for(let out=4.4;out<7.4;out+=.5){
    const ring=[f.at(u,out),f.at(u+.5,out),f.at(u+.5,out+.5),f.at(u,out+.5)];
    if(ring.some(p=>FACILITY_COLLIDERS.some(c=>polygonOverlap(p.x,p.z,c.polygon,.25))))continue;
    cells.push(ring);
  }
  return cells;
}
export const rectInFrame=(frame,u0,u1,v0,v1)=>[frame.at(u0,v0),frame.at(u1,v0),frame.at(u1,v1),frame.at(u0,v1)];
export { MAIN_HALL_APPROACH };
const agora=FACILITIES.find(f=>f.id==='fac_agora_courtyard');
export const AGORA={ring:agora.rings[0],frame:edgeFrame(agora.rings[0],3),height:1.6,run:4.8,steps:12};
AGORA.stairStart=AGORA.frame.length*.30;AGORA.stairEnd=AGORA.frame.length*.66;
AGORA.ramp=rectInFrame(AGORA.frame,AGORA.stairStart,AGORA.stairEnd,-.15,AGORA.run);
const student=FACILITIES.find(f=>f.id==='bldg_07');
export const STUDENT_TERRACES=[2,4,5].map(index=>({id:`student_terrace_${index}`,frame:edgeFrame(student.rings[0],index),height:.6,landing:.85,run:2.4,steps:5}));
// User-authored field-visit presentation contract retained from previously reviewed source.
export const STUDENT_CENTER_FIELDTRIP_PRESENTATION=Object.freeze({
  observedEdges:Object.freeze([0,2,4,5,9,10,12,13,15,16,17]),
  waterfrontEdges:Object.freeze([2,4,5]),
  ribbonYs:Object.freeze([3.6,6.1,8.6,11.1]),
  groundFloorGlass:'#2f5058',
  canopy:'#d7cbb5'
});
export { GATE_FRAME };
const GATE_BOOTH_STRUCTURE=mainGateProductionStructure('gate_security_booth');
export const GATE_BOOTH=GATE_BOOTH_STRUCTURE.footprint;
export const LIBRARY_WEST=edgeFrame(BUILDINGS.find(b=>b.id==='bldg_jungseok').vertices,0);
const libraryRing=BUILDINGS.find(b=>b.id==='bldg_jungseok').vertices;
export const LIBRARY_APPROACHES=[
  {id:'library_front',frame:edgeFrame(libraryRing,6),height:LIBRARY_ENTRY_HEIGHT,...LIBRARY_FRONT_STAIR,steps:22},
  {id:'library_rear',frame:edgeFrame(libraryRing,13),height:.30,landing:1.1,run:1.2,steps:3,inset:.55}
];
// October field photos pp. 8, 25–27: the entrance landing projects between
// two side stairs as a low, rounded lookout. These offsets are game units, not a survey.
const balconyFront=LIBRARY_APPROACHES[0];
export const LIBRARY_BALCONY_HALF=3.5;
const balconyCenter=balconyFront.frame.length/2;
// Broaden the lookout outward without taking any width from the two stair flights.
export const LIBRARY_BALCONY_PROJECTION=3.6;
export const LIBRARY_BALCONY_LIP=Object.freeze(Array.from({length:17},(_,i)=>{
  const u=(i/8-1)*LIBRARY_BALCONY_HALF;
  const out=balconyFront.landing+LIBRARY_BALCONY_PROJECTION*(1-(u/LIBRARY_BALCONY_HALF)**4);
  return Object.freeze({u:u+balconyCenter,out});
}));
const balconyPoint=({u,out})=>balconyFront.frame.at(u,out);
const balconyGuards=LIBRARY_BALCONY_LIP.slice(1).map((b,i)=>{
  const a=LIBRARY_BALCONY_LIP[i],p=balconyPoint(a),q=balconyPoint(b);
  const len=Math.hypot(q.x-p.x,q.z-p.z),dx=(q.z-p.z)/len*.052,dz=(p.x-q.x)/len*.052;
  return {id:`library_balcony_guard_${i}`,polygon:[
    {x:p.x+dx,z:p.z+dz},{x:q.x+dx,z:q.z+dz},{x:q.x-dx,z:q.z-dz},{x:p.x-dx,z:p.z-dz}
  ],minY:0,maxY:balconyFront.height+.56};
});
function libraryBalconyLipAt(u){
  const left=balconyCenter-LIBRARY_BALCONY_HALF;
  const t=(u-left)/(2*LIBRARY_BALCONY_HALF)*16;
  const i=Math.max(0,Math.min(15,Math.floor(t))),a=LIBRARY_BALCONY_LIP[i],b=LIBRARY_BALCONY_LIP[i+1];
  return a.out+(b.out-a.out)*(t-i);
}
export function libraryStairHeight(t,out){
  return stairTreadHeight(t,out);
}
export const librarySideRailStart=(t,side)=>t.id==='library_front'?(side===0?4:t.landing):0;
// Geometry and collision share these game-scale terraces. The west head
// remains full height where it meets the existing upper path.
const frontEnd=balconyFront.landing+balconyFront.run;
const cheekSections=[
  {side:'left',edge:'outer',u0:0,u1:balconyFront.inset,head:3.75,edges:[3.75,5.0,6.4,frontEnd]},
  {side:'right',edge:'outer',u0:balconyFront.frame.length-balconyFront.inset,u1:balconyFront.frame.length,head:1.4,edges:[1.4,3.55,5.75,frontEnd]},
  {side:'left',edge:'inner',u0:balconyCenter-LIBRARY_BALCONY_HALF,u1:balconyCenter-LIBRARY_BALCONY_HALF+.35,edges:[1.85,3.5,5.55,frontEnd]},
  {side:'right',edge:'inner',u0:balconyCenter+LIBRARY_BALCONY_HALF-.35,u1:balconyCenter+LIBRARY_BALCONY_HALF,edges:[1.85,3.5,5.55,frontEnd]}
];
export const LIBRARY_FRONT_CHEEKS=Object.freeze(cheekSections.flatMap(({side,edge,u0,u1,head,edges})=>{
  const nearFlight=(side==='left')===(edge==='outer')?u1-.13:u0+.13;
  const bands=edges.slice(1).map((v1,i)=>Object.freeze({
    id:`${side}_${edge}_${i}`,u0,u1,v0:edges[i],v1,
    height:Math.round((libraryStairHeight(balconyFront,edges[i]+.025)+.075)*1000)/1000,
    rail:nearFlight
  }));
  return head?[Object.freeze({id:side,u0,u1,v0:0,v1:head,height:balconyFront.height,rail:null}),...bands]:bands;
}));
const libraryCheekObstacles=LIBRARY_FRONT_CHEEKS.flatMap(c=>{
  const {frame}=balconyFront;
  const wall={id:c.rail===null?`library_front_shoulder_${c.id}`:`library_front_cheek_${c.id}`,
    polygon:rectInFrame(frame,c.u0,c.u1,c.v0,c.v1),minY:0,maxY:c.height};
  if(c.rail===null)return [wall];
  return [wall,{id:`library_front_handrail_${c.id}`,
    polygon:rectInFrame(frame,c.rail-.045,c.rail+.045,c.v0,c.v1),minY:c.height,maxY:c.height+.46}];
});
export function libraryApproachHeight(x,z){
  for(const t of LIBRARY_APPROACHES){const q=t.frame.local({x,z});
    if(q.u>=t.inset&&q.u<=t.frame.length-t.inset&&q.out>=0&&q.out<=t.landing+t.run){
      if(t===balconyFront&&Math.abs(q.u-balconyCenter)<LIBRARY_BALCONY_HALF) {
        return q.out<=libraryBalconyLipAt(q.u)+1e-7?t.height:0;
      }
      return libraryStairHeight(t,q.out);
    }
  }
  return 0;
}

// A look that draws the campus with other ground may say how high people walk on it; null leaves a place as it is.
let raised=null, visualLift=null;
export function setRaisedGround(height=null, lift=null) { raised=height; visualLift=lift; }
// The anime terrain shader adds this offset after collision and network positions are evaluated.
// Use differences to measure an incline, never add it to a player's local Y.
export function groundLift(x,z) { return visualLift?.(x,z) ?? 0; }
export function roadviewGroundHeight(x,z) { return raised?.(x,z)??ownGroundHeight(x,z); }
/** The same for the people of the campus. Where such a look has a bridge, only the player climbs it: they walk below, wherever the player is. */
export function peopleGroundHeight(x,z) { return raised?.(x,z,true)??ownGroundHeight(x,z); }
/** The ground without such a look. Every visit starts on it, because a look comes later. */
export function ownGroundHeight(x,z) {
  const sportsHeight=stadiumGroundHeight(x,z);
  if(sportsHeight!==null)return sportsHeight;
  const gardenHeight=libraryGardenGroundHeight(x,z);
  if(gardenHeight!==null)return gardenHeight;
  const p={x,z};let height=Math.max(campusReliefHeight(x,z),hallApproachHeight(x,z),libraryRouteGroundHeight(x,z)??0,libraryApproachHeight(x,z),northApproachHeight(x,z),gazeboGroundHeight(x,z),biryongGroundHeight(x,z));
  if(polygonOverlap(x,z,AGORA.ring,0))height=AGORA.height;
  const a=AGORA.frame.local(p);
  if(a.u>=AGORA.stairStart&&a.u<=AGORA.stairEnd&&a.out>=0&&a.out<=AGORA.run)
    height=Math.max(height,stairTreadHeight(AGORA,a.out));
  // Legacy terrace frames remain anchor metadata; the connected model owns student support.
  return height;
}

// Low game-scale beds reuse the existing ground. The same rings drive the
// masonry and collision, leaving the center path and both stair approaches open.
const forecourtPoint=(u,v)=>balconyFront.frame.at(balconyCenter+u,v);
export const LIBRARY_FORECOURT_BEDS=Object.freeze([-1,1].map(side=>{
  const center=side*2.1,v=6.46;
  const offsets=[[-.82,-.31],[.82,-.31],[.94,-.20],[.94,.20],[.82,.31],[-.82,.31],[-.94,.20],[-.94,-.20]];
  const polygon=offsets.map(([du,dv])=>forecourtPoint(center+du,v+dv));
  if(polygon.reduce((area,p,i)=>area+p.x*polygon[(i+1)%polygon.length].z-p.z*polygon[(i+1)%polygon.length].x,0)>0)polygon.reverse();
  const ground=polygon.map(p=>roadviewGroundHeight(p.x,p.z));
  return Object.freeze({id:'library_forecourt_bed_'+(side<0?'west':'east'),polygon,ground,center,v,
    minY:Math.min(...ground)-.02,maxY:Math.max(...ground)+.20});
}));

export const ROADVIEW_OBSTACLES=[
  ...GAZEBO_COLLIDERS,
  ...POND_TRUNK_COLLIDERS,
  ...balconyGuards,
  ...LIBRARY_FORECOURT_BEDS,
  ...libraryCheekObstacles,
  ...LIBRARY_APPROACHES.filter(t=>t!==balconyFront).flatMap(t=>[0,t.frame.length-t.inset].flatMap((u,i)=>[
    {id:`${t.id}_side_${i}`,polygon:rectInFrame(t.frame,u,u+t.inset,0,t.landing+t.run),minY:0,maxY:t.height},
    {id:`${t.id}_side_rail_${i}`,polygon:rectInFrame(t.frame,u,u+t.inset,librarySideRailStart(t,i),t.landing+t.run),minY:t.height,maxY:t.height+.45}
  ])),
  {id:'gate_security_booth',polygon:GATE_BOOTH,minY:0,maxY:GATE_BOOTH_STRUCTURE.collisionMaxY},
  // Retaining edge also acts as a guard: only the stair opening is walkable.
  ...[[0,AGORA.stairStart],[AGORA.stairEnd,AGORA.frame.length]].map(([a,b],i)=>({
    id:`fac_agora_courtyard_guard_${i}`,polygon:rectInFrame(AGORA.frame,a,b,-.12,.12),minY:0,maxY:AGORA.height+.9
  }))
];

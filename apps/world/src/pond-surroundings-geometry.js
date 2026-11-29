import { FacilityMeshBatch } from './facility-mesh-batch.js';
import { POND_RING, POND_TREE_SEATING, roadviewGroundHeight, edgeFrame, pondSeatTrees, pondBankTrees, pondTrunkShape, pondPromenadeCells } from './roadview-layout.js';
import { fillPavedWalk } from './back-approach-geometry.js';
import { distanceToRoad, roadFrame } from './campus-road-layout.js';
import { STUDENT_BACK_GATE_WALK } from './back-approach-layout.js';
import { INKYUNG_NORTH_SHORE } from './inkyung-north-shore-layout.js';
import { polygonOverlap } from './polygon-collision.js';
import { FLAT_GROUND_Y as G } from './flat-ground-surface.js';
import { FISHING_SPOTS,FISHING_SPOT_RADIUS } from './activity/fishing-spots.js';
import { INKYUNG_DOCK,INKYUNG_WATER_Y } from './mounts/duck-boat-motion.js';

export const POND_COLORS=Object.freeze({stone:'#b8b4a5',bank:'#8c8a7c',path:'#a47e6d',northWalk:'#a79a81',wood:'#776750',trunk:'#6c5942',leaves:'#527745',willow:'#64854a',canopyAccent:'#66834c'});

export const NORTH_SHORE_FINISH_COLORS=Object.freeze({
  terminal:Object.freeze(['#8b9274','#95967b','#9e987d']),
  drain:'#535957',drainSlots:'#797970',hedge:'#636e41',hedgeTips:'#7f884d'
});

const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
function crosses(a,b,c,d){
  return cross(a,b,c)*cross(a,b,d)<-1e-10 && cross(c,d,a)*cross(c,d,b)<-1e-10;
}
function outsideWater(ring){
  if(ring.some(p=>polygonOverlap(p.x,p.z,POND_RING)))return false;
  if(POND_RING.some(p=>polygonOverlap(p.x,p.z,ring)))return false;
  return ring.every((a,i)=>POND_RING.every((c,j)=>!crosses(a,ring[(i+1)%ring.length],c,POND_RING[(j+1)%POND_RING.length])));
}
function stoneShore(batch){
  // Photos establish an irregular stone margin. This is a flush visual cap,
  // not a surveyed bank height or a new walkable wall. Water stays untouched.
  for(let edge=0;edge<POND_RING.length;edge++){
    const f=edgeFrame(POND_RING,edge);
    for(let u=.10,index=0;u<f.length-.10;u+=.62,index++){
      const end=Math.min(u+.59,f.length-.10),width=.46+.07*Math.sin(index*2.3+edge);
      const capWidth=edge===0?width*.30:width;
      const ring=[f.at(u,.025),f.at(end,.025),f.at(end,capWidth),f.at(u,capWidth)];
      if(!outsideWater(ring))continue;
      const vertices=ring.map(p=>[p.x,G.EDGE,p.z]);
      const [a,b,c]=vertices;
      if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0)vertices.reverse();
      batch.quad(POND_COLORS.stone,...vertices);
    }
  }
}
// One illustrative section along the existing promenade. This is a dry-side
// visual profile, not a change to the water plane, collider, or walking grade.
function shapedBank(batch,edge=1){
  const frame=edgeFrame(POND_RING,edge),start=frame.length*(edge===0?.01:.22),end=frame.length*(edge===0?.99:.78);
  const n=Math.ceil((end-start)/.66);
  const clear=p=>Math.hypot(p.x-INKYUNG_DOCK.shore.x,p.z-INKYUNG_DOCK.shore.z)>2.2&&
    FISHING_SPOTS.every(({position:q})=>Math.hypot(p.x-q.x,p.z-q.z)>FISHING_SPOT_RADIUS+.46);
  const point=(i,t)=>{
    const u=start+(end-start)*i/n, fade=Math.min(1,i/3,(n-i)/3);
    const crest=.035+fade*(.173+.034*Math.sin(i*1.83));
    return [
      {...frame.at(u,.036),y:INKYUNG_WATER_Y+.004},
      {...frame.at(u,.17+.028*Math.sin(i*2.5)),y:.035+fade*(.069+.024*Math.cos(i*1.67))},
      {...frame.at(u,.37+.059*Math.cos(i*1.4)),y:crest},
      {...frame.at(u,.79+.075*Math.sin(i*.9)),y:G.EDGE+.002},
    ][t];
  };
  for(let i=0;i<n;i++){
    const a=[0,1,2,3].map(j=>point(i,j)),b=[0,1,2,3].map(j=>point(i+1,j));
    const footprint=[a[0],b[0],b[3],a[3]];
    if(!footprint.every(clear)||!outsideWater(footprint))continue;
    for(let j=0;j<3;j++){
      const ring=[a[j],b[j],b[j+1],a[j+1]];
      if(!outsideWater(ring)||!ring.every(clear))continue;
      const v=ring.map(p=>[p.x,p.y,p.z]);
      const [x,y,z]=v;
      if((y[2]-x[2])*(z[0]-x[0])-(y[0]-x[0])*(z[2]-x[2])<0)v.reverse();
      batch.quad(edge===0&&(i+j)%4===0?POND_COLORS.wood:POND_COLORS.bank,...v);
    }
  }
}
function promenade(batch){
  // The canonical pond edge already owns this collision-safe three-metre strip.
  // Render it as the missing lakeside pedestrian road rather than inventing a new surveyed line.
  const bank=edgeFrame(POND_RING,1);
  for(const ring of pondPromenadeCells()){
    // The 2026-04 street view distinguishes a brick seating promenade from
    // the rough buff north path. Pale panels are a stylized repeat, not a survey.
    const {u,out}=bank.local(ring[0]);
    const panel=Math.round((u+.5)*2)%6>=2&&Math.round((u+.5)*2)%6<=3&&out>5.2&&out<6.2;
    const vertices=ring.map(p=>[p.x,G.SURFACE,p.z]);
    const [a,b,c]=vertices;
    if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0)vertices.reverse();
    batch.quad(panel?POND_COLORS.stone:POND_COLORS.path,...vertices);
  }
}
function seatRing(batch,center){
  // Existing 4 × 8 interaction design is the sole seat placement authority.
  // These ring seats are gameplay presentation, not a claim about photographed furniture.
  const {slabs,ringRadius,slabY,slabSize}=POND_TREE_SEATING;
  for(let i=0;i<slabs;i++){
    const a=i/slabs*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),yaw=Math.atan2(dx,dz)*180/Math.PI;
    const x=center.x+dx*ringRadius,z=center.z+dz*ringRadius;
    batch.box(POND_COLORS.wood,[x,slabY,z],slabSize,yaw);
    batch.box(POND_COLORS.wood,[x,(slabY-slabSize[1]/2)/2,z],[.10,slabY-slabSize[1]/2,.18],yaw);
  }
}
function tree(batch,p,{seat=false}={}){
  const hero=p.heroWillow===true,willow=p.willow===true;
  const height=hero?5.8:seat?3.4:4.3,radius=hero?3.2:seat?1.7:2.1;
  const trunk=pondTrunkShape(p,seat);
  batch.tube(POND_COLORS.trunk,[p.x,0,p.z],[p.x,trunk.height,p.z],trunk.radius,6);
  const color=willow?POND_COLORS.willow:POND_COLORS.leaves;
  batch.crown(color,[p.x,height,p.z],[radius*2,willow?2.3:2.5,radius*2]);
  // Secondary canopy remains above the published trunk/seat shape.
  const lean=Math.sin(p.x*.71+p.z*.37);
  if(!seat) {
    // Broaden the existing north-bank canopy without adding another trunk or
    // changing the fishing approach. All leaf lobes are above avatar clearance.
    if(p.z>40)batch.crown(POND_COLORS.canopyAccent,[p.x+1.08,height+.28,p.z+1.04],[5.1,2.35,4.5]);
    batch.crown(POND_COLORS.canopyAccent,[p.x+radius*.32*lean,height+.72,p.z+radius*.25],
      [radius*1.65,willow?2.05:2.15,radius*1.52]);
    batch.crown(color,[p.x-radius*.47*lean,height+.35,p.z-radius*.34],
      [radius*1.64,willow?1.8:2.10,radius*1.46]);
  }
  if(willow)for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=p.x+Math.cos(a)*radius*.73,z=p.z+Math.sin(a)*radius*.73;
    // Coarse hanging lobes survive distance/quality changes with the silhouette.
    // Their bottoms stay above the standing player's head; no new collision.
    batch.crown(color,[x,hero?3.8:3.15,z],[hero?.95:.65,hero?2.9:1.7,hero?.95:.65]);
  }
}

export function fillPondSurroundingsBase(batch){
  stoneShore(batch);
  shapedBank(batch);
  promenade(batch);
  for(const {center} of pondSeatTrees()){seatRing(batch,center);tree(batch,center,{seat:true});}
  for(const p of pondBankTrees())tree(batch,p);
  return batch;
}

function finishNorthShore(batch,walk,masks){
  const F=NORTH_SHORE_FINISH_COLORS;
  // A flush slot drain on the paved side of the brick-to-earth transition.
  // Samples the old ground solver; even the grate bars cannot affect movement.
  const join=walk.at(-1).frame;
  function paint(color,a,b,c,d,lift){
    const ring=[join.at(a,c),join.at(a,d),join.at(b,d),join.at(b,c)];
    if(!outsideWater(ring))return;
    batch.quad(color,...ring.map(({x,z})=>[x,roadviewGroundHeight(x,z)+lift,z]));
  }
  paint(F.drain,.42,1.58,.60,.79,G.PAINT+.002);
  for(let i=0;i<12;i++){
    const u=.456+i*.092;
    paint(F.drainSlots,u,u+.028,.603,.787,G.PAINT+.003);
  }

  // Short, broken, knee-high clusters in the dry verge, not on the fishing
  // stand or the walking strip. Collision and interaction anchors stay put.
  const bank=walk[1].frame;
  const trees=[...pondBankTrees(),...pondSeatTrees().map(({center})=>center)];
  for(const [i,u] of [.67,1.19,1.82,2.45,3.49,3.99,4.65].entries()){
    const p=bank.at(u,-1.50+.05*Math.sin(i*1.7)),r=.34+.04*Math.cos(i*2.4);
    if([...walk,...masks].some(s=>distanceToRoad(p,s)<=s.road.width/2+r+.07))continue;
    const far=(q,clear)=>Math.hypot(p.x-q.x,p.z-q.z)>clear+r;
    if(!far(INKYUNG_DOCK.shore,2.2)||
      FISHING_SPOTS.some(({position})=>!far(position,FISHING_SPOT_RADIUS+.12))||
      trees.some(q=>!far(q,POND_TREE_SEATING.ringRadius+.30))||
      polygonOverlap(p.x,p.z,POND_RING,r+.17))continue;
    const y=roadviewGroundHeight(p.x,p.z),h=.31+.09*Math.sin(i*2.2);
    batch.crown(F.hedge,[p.x,y+h*.4,p.z],[2*r,h,1.65*r]);
    batch.crown(F.hedgeTips,[p.x+r*.17,y+h*.67,p.z+r*.13],[1.40*r,h*.75,1.12*r]);
  }
}
export function fillPondNorthShore(batch){
  shapedBank(batch,0);
  const trunkRoad=STUDENT_BACK_GATE_WALK;
  const masks=trunkRoad.points.slice(1).map((p,i)=>({frame:roadFrame(trunkRoad.points[i],p),road:trunkRoad}));
  const route=INKYUNG_NORTH_SHORE;
  const walk=route.points.slice(1).map((p,i)=>({frame:roadFrame(route.points[i],p),road:route}));
  // Low-contrast earth at the terminal fades into the surrounding bank.
  // Color changes on the paved strip only; centerline, width and normal seams
  // elsewhere remain identical, and the terminal cannot read as a new route.
  fillPavedWalk(batch,route,masks,[POND_COLORS.northWalk,POND_COLORS.bank,POND_COLORS.stone],G.PAINT,
    (i,j)=>i===0&&j<3
      ? [NORTH_SHORE_FINISH_COLORS.terminal[j],NORTH_SHORE_FINISH_COLORS.terminal[Math.max(0,j-1)],null]
      : null);
  finishNorthShore(batch,walk,masks);
  return batch;
}

// Persistent, independent owner: bldg_07's renderer and its LOD cannot suppress
// these active seats or make the shoreline vanish. No texture, light or collider.
export function buildPondSurroundingsBase(root){
  const batch=new FacilityMeshBatch();fillPondSurroundingsBase(batch);
  batch.finish(root,'pond_surroundings_base');
  fillPondNorthShore(new FacilityMeshBatch()).finish(root,'inkyung_north_shore');
}

// Prototype only. Entry point from OSM, dimensions/bearing NOT surveyed.
export const DESIGN=Object.freeze({halfWidth:1.5,depth:2.2,height:2.0,apronDepth:1.75,
  title:'인하대역',exit:4,verifiedGeometry:false,verifiedPlacement:false,authority:false});
export function modelPlan({anchor,roadFoot}) {
  const dx=roadFoot.x-anchor.x,dz=roadFoot.z-anchor.z,len=Math.hypot(dx,dz);
  if(!Number.isFinite(len)||len<.1)throw Error('Invalid frame');
  const forward={x:dx/len,z:dz/len},right={x:forward.z,z:-forward.x};
  const at=(u,v)=>({x:anchor.x+u*right.x+v*forward.x,z:anchor.z+u*right.z+v*forward.z});
  const boxes=[];
  const box=(id,u,v,y,w,d,h,material)=>boxes.push(Object.freeze({id,u,v,y,w,d,h,material}));
  box('foundation',0,-1.1,.055,3,2.2,.11,'concrete');
  box('rear-sealed',0,-2.08,.85,2.7,.12,1.6,'dark');
  box('closed-entry',0,-.64,.52,2.34,.08,.96,'dark');
  // Visible model closure: handrail barrier, not a simulated public entrance.
  for(const k of [-1,0,1])box('closure-post'+k,k*.92,-.19,.53,.09,.10,.90,'metal');
  for(const y of [.26,.65,.92])box('closure-rail'+y,0,-.19,y,1.92,.065,.045,'metal');
  for(const sign of [-1,1]){
    box('front-pillar'+sign,sign*1.29,-.13,.96,.42,.26,1.92,'concrete');
    box('rear-pillar'+sign,sign*1.29,-2.08,.96,.24,.24,1.92,'concrete');
    box('side-plinth'+sign,sign*1.33,-1.09,.45,.29,1.86,.79,'concrete');
    box('glass'+sign,sign*1.33,-1.10,1.24,.055,1.73,.77,'glass');
    for(let k=0;k<3;k++)box('mullion'+sign+'-'+k,sign*1.33,-.48-k*.6,1.23,.06,.055,.86,'metal');
  }
  box('roof',0,-1.09,1.90,3.0,2.26,.20,'concrete');
  box('front-fascia',0,.025,1.78,2.94,.12,.31,'concrete');
  box('frieze',0,.006,1.53,2.25,.09,.18,'metal');
  box('nameboard',0,.102,1.79,2.32,.055,.23,'sign');
  box('apron',0,.875,.018,3,1.75,.036,'paving');
  box('tactile',0,.32,.044,2.08,.18,.018,'tactile');
  box('drain',-.12,1.58,.041,2.75,.095,.018,'metal');
  // Approximate gray paving, no copied photo texture.
  for(let i=-3;i<=3;i++)for(let j=0;j<4;j++)
    box('joint'+i+'-'+j,i*.42,.22+j*.41,.045,.385,.38,.012,(i+j)%5===0?'pavingDark':'pavingLight');
  return {anchor,forward,right,at,boxes:Object.freeze(boxes),approach:at(0,1.15),closed:true};
}

// OSM node 4741793362, version 6, 2025-12-13. © OpenStreetMap contributors / ODbL.
// The model threshold at this node is explicitly a game-scale proposal, not a surveyed position/bearing.
import { geoToWorld } from '../geo-coordinates.js';
export const STATION_EXIT4=Object.freeze(geoToWorld(37.4490116,126.6500924));
// Derived nearest mapped road foot from exact main real-map.js, not the surveyed facing.
const ROAD_FOOT=Object.freeze({x:-144.36748390072384,z:-23.099411046535725});
export const station4Plan=()=>modelPlan({anchor:STATION_EXIT4,roadFoot:ROAD_FOOT});
const points=(p,lo,hi)=>[[-1.5,lo],[1.5,lo],[1.5,hi],[-1.5,hi]].map(([u,v])=>Object.freeze(p.at(u,v)));
export const stationPaint=p=>points(p,-2.22,1.75).map(({x,z})=>[x,z]);
export const stationSolids=p=>[Object.freeze({id:'station4-preview-closed',polygon:Object.freeze(points(p,-2.22,.13)),minY:0,maxY:2.0,finite:true})];
// Exclude only plants whose crown overlaps the approximate proposed footprint; source is not mutated.
export function stationPlants(plants,p) {
  return plants.filter(({x,z,radius=0})=>{
    const dx=x-p.anchor.x,dz=z-p.anchor.z,u=dx*p.right.x+dz*p.right.z,v=dx*p.forward.x+dz*p.forward.z;
    const du=Math.max(Math.abs(u)-1.5,0),dv=Math.max(-2.22-v,v-1.75,0);
    return du*du+dv*dv>Math.max(0,radius)**2;
  });
}

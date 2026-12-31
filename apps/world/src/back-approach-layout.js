import { geoToWorld } from './geo-coordinates.js';
import { roadFrame, distanceToRoad } from './campus-road-layout.js';
import { polygonOverlap } from './polygon-collision.js';
import { BACK_GATE, BACK_SEGMENTS } from './back-gate-layout.js';
import { studentCenterFrontPoint } from './student-center-front.js';
import { P1A_EAST_ROUTES } from './pond-east-access-p1a.js';

import data from '../data/reality/evidence/roads/back-approaches.json' with { type: 'json' };
export const BACK_APPROACH_ROADS=data.roads.map(r=>({...r,vertices:r.line.map(ll=>geoToWorld(...ll))}));
export const BACK_APPROACH_SEGMENTS=BACK_APPROACH_ROADS.flatMap(r=>r.vertices.slice(1).map((p,i)=>({id:`${r.id}_${i}`,road:r,frame:roadFrame(r.vertices[i],p)})));
export const backApproachClear=(p,pad=0)=>BACK_APPROACH_SEGMENTS.every(s=>distanceToRoad(p,s)>s.road.width/2+pad);
export function backApproachFootprintClear(polygon){
  // Presentation-only shop estimates yield to the observed road network.
  // Loading the same solids in a winter room and in the client would otherwise
  // sample every road for every shop, including those on unrelated blocks.
  const xs=polygon.map(p=>p.x), zs=polygon.map(p=>p.z);
  const minX=Math.min(...xs), maxX=Math.max(...xs), minZ=Math.min(...zs), maxZ=Math.max(...zs);
  return BACK_APPROACH_SEGMENTS.every(s=>{
    const start=s.frame.at(0), end=s.frame.at(s.frame.length), pad=s.road.width/2+.4;
    if(Math.max(start.x,end.x)<minX-pad || Math.min(start.x,end.x)>maxX+pad ||
       Math.max(start.z,end.z)<minZ-pad || Math.min(start.z,end.z)>maxZ+pad)return true;
    const count=Math.ceil(s.frame.length/.4);
    for(let i=0;i<=count;i++){
      const p=s.frame.at(s.frame.length*i/count);
      if(polygonOverlap(p.x,p.z,polygon,pad))return false;
    }
    return true;
  });
}


// Reference checked in Naver satellite / street panorama: the wide lane
// between the student center and pond continues past the IIAC park fork
// toward the gate. Approximate in world coordinates; no imagery embedded.
const eastService = P1A_EAST_ROUTES.find(r=>r.sourceId==='osm_way_481241663');
const northEnd = eastService.vertices.at(-1);
export const STUDENT_BACK_GATE_ROADS = BACK_SEGMENTS.filter(s=>
 s.road.osmWayId===216916385 || (s.road.osmWayId===216916383&&s.id.endsWith('_1')));
export const STUDENT_BACK_GATE_WALK = Object.freeze({
 id:'student_center_back_gate_walk', width:3.10,
 points:Object.freeze([
  studentCenterFrontPoint(),
  {x:144.55,z:40},
  {x:northEnd.x+.62,z:northEnd.z+1.15},
  {x:145.48,z:49},
  {x:144.9,z:59},
  {x:144.6,z:69},
  {x:144.2,z:82},
  {x:143.75,z:92},
  {...BACK_GATE}
 ].map(Object.freeze))
});

// The side branch reads as the park frontage rather than replacing the
// verified northbound road. Heights and the existing building stay untouched.
const hitechAccess=BACK_SEGMENTS.find(s=>s.id==='back_216916382_0');
export const IIAC_HITECH_WALK=Object.freeze({
 id:'iiac_hitech_entrance_walk',width:2.32,
 points:Object.freeze([
  STUDENT_BACK_GATE_WALK.points[4],
  ...[{x:148,z:58},{x:152.4,z:55.5},{x:157.1,z:56.1},{x:160.8,z:60.9},{x:161,z:68},
   hitechAccess.frame.at(0),{x:161.15,z:75.95}].map(Object.freeze)
 ])
});
export const IIAC_HITECH_EXISTING_ROADS=Object.freeze([hitechAccess]);
// World marker outside both pavements, placed for pedestrians approaching north.
export const IIAC_WAYFINDING=Object.freeze({id:'iiac_park_wayfinding_pole',x:147.28,z:55.83,radius:.10});
const {id,x,z,radius}=IIAC_WAYFINDING;
export const IIAC_WAYFINDING_COLLIDER=Object.freeze({
 id,minY:0,maxY:1.55,polygon:Object.freeze(Array.from({length:8},(_,i)=>{
  const a=i*Math.PI/4;return Object.freeze({x:x+radius*Math.cos(a),z:z+radius*Math.sin(a)});
 }))
});

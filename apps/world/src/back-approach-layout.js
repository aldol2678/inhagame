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
  return BACK_APPROACH_SEGMENTS.every(s=>{
    const count=Math.ceil(s.frame.length/.4);
    for(let i=0;i<=count;i++){
      const p=s.frame.at(s.frame.length*i/count);
      if(polygonOverlap(p.x,p.z,polygon,s.road.width/2+.4))return false;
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

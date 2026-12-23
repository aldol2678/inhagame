import { MAIN_HALL_APPROACH, HALL_STAIR_FLIGHTS, hallPoint } from './main-hall-approach.js';
import { SITE_FEATURES } from './basic-campus.js';
import { CAMPUS_PATH_WIDTHS, roadFrame } from './campus-road-layout.js';
import { nearestPolylinePoint } from './library-garden-layout.js';

// The two pool-side avenues continue to the hall's transverse lane in the
// university-provided aerial published 2025-12-28. The photograph does not
// establish surveyed width, stair count or elevation. Existing source endpoints
// and the same nearest projection formerly used by the nav graph own this patch.
const across=SITE_FEATURES.find(f=>f.id==='site_481241692');
export const MAIN_HALL_WALKWAY_SOURCE_IDS=Object.freeze(['site_481241657','site_258995842',across.id]);
export const MAIN_HALL_WALKWAYS=Object.freeze(MAIN_HALL_WALKWAY_SOURCE_IDS.slice(0,2).map((sourceId,i)=>{
  const source=SITE_FEATURES.find(f=>f.id===sourceId),start=source.vertices.at(-1);
  const end=nearestPolylinePoint(start,across.vertices);
  const points=Object.freeze([Object.freeze({...start}),Object.freeze({...end})]);
  return Object.freeze({id:`main_hall_walkway_${i===0?'west':'east'}`,sourceId,
    points,width:CAMPUS_PATH_WIDTHS[sourceId]||3.5,frame:roadFrame(...points)});
}));

// Each flight joins the existing cross-lane exactly. Both reach the same
// raised forecourt; the central planted terrace is not a navigation shortcut.
const {landing}=MAIN_HALL_APPROACH;
export const HALL_ENTRY_WALKS=Object.freeze(HALL_STAIR_FLIGHTS.map(({id,u})=>{
 const top=hallPoint(u,landing*.65);
 const foot=nearestPolylinePoint(hallPoint(u,9.6),across.vertices);
 return Object.freeze({id:'main_hall_stairs_'+id,points:Object.freeze([foot,top])});
}));
export const HALL_UPPER_WALK=Object.freeze({id:'main_hall_upper_walk',points:Object.freeze([
 HALL_ENTRY_WALKS[0].points.at(-1),hallPoint(0,landing*.65),HALL_ENTRY_WALKS[1].points.at(-1)
])});
export const HALL_ENTRY_WALK=HALL_ENTRY_WALKS[0].points;

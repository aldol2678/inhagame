import { roadFrame } from './campus-road-layout.js';

// April 2026 Naver panorama, viewed from the IIAC side: a deep horizontal
// canopy, a shadowed glazed entrance and short side rails. The game anchor
// is approximate; the existing building footprint and forecourt own access.
const C=Object.freeze({
 stone:'#cdc8b8', lip:'#e0dacf', soffit:'#a8a398', recess:'#3c4542',
 glazing:'#4b6669', frame:'#919c96', paving:'#b4ad9c', rail:'#738078'
});
export function HITECH_ENTRY(facility){
 const ring=facility.rings[0],a=ring[6],b=ring[7],frame=roadFrame(a,b),u=8.45;
 const at=(x,out)=>frame.at(u+x,-out);
 const groundFixtures=[
  ...[-1.62,1.62].flatMap(x=>[.42,1.37].map(out=>({...at(x,out),r:.034}))),
  ...[4.5,4.92,5.34,5.76].flatMap(x=>[1.92,2.29].map(out=>({...at(x,out),r:.038})))
 ];
 return {at,yaw:-Math.atan2(b.z-a.z,b.x-a.x)*180/Math.PI,door:at(0,.18),
  landing:at(0,2.52),clearance:2.21,groundFixtures};
}

export function fillHitechEntry(batch,facility){
 const {at,yaw,clearance}=HITECH_ENTRY(facility);
 const p=(x,y,out)=>{const q=at(x,out);return [q.x,y,q.z];};
 const box=(color,x,y,out,w,h,d)=>batch.box(color,p(x,y,out),[w,h,d],yaw);
 const tube=(color,x,y,v,a,b,c,r)=>batch.tube(color,p(x,y,v),p(a,b,c),r,5);

 // No new platform height, doorway collider, or path: ground is the existing forecourt.
 box(C.paving,0,.035,1.27,4.12,.022,2.5);
 box(C.paving,5.13,.025,2.10,1.72,.022,.87);
 box(C.recess,0,1.13,.13,3.35,2.2,.17);
 for(const x of [-1.16,-.39,.39,1.16])box(C.glazing,x,1.07,.236,.71,1.94,.032);
 for(const x of [-1.56,-.78,0,.78,1.56])box(C.frame,x,1.08,.268,.045,2.02,.048);
 box(C.frame,0,1.88,.27,3.13,.058,.052);
 for(const x of [-.12,.12])box(C.lip,x,1.04,.295,.025,.19,.035);
 for(const x of [-1.92,1.92])box(C.stone,x,1.13,.19,.4,2.21,.40);
 box(C.soffit,0,clearance+.085,1.08,4.75,.17,2.32);
 box(C.lip,0,clearance+.20,2.19,4.75,.17,.14);
 for(const x of [-1.47,1.47])tube(C.frame,x,3.14,.22,x,clearance+.26,1.78,.04);
 for(const x of [-1.62,1.62]){
  for(const v of [.42,1.37])tube(C.rail,x,.055,v,x,.61,v,.031);
  tube(C.rail,x,.61,.42,x,.61,1.37,.031);
 }
 for(const x of [4.5,4.92,5.34,5.76]){
  tube(C.rail,x,.03,1.92,x,.38,1.92,.031);
  tube(C.rail,x,.38,1.92,x,.38,2.29,.031);
  tube(C.rail,x,.38,2.29,x,.03,2.29,.031);
 }
 return batch;
}

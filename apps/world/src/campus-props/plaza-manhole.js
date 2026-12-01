// Only visible top faces of the procedural cover belong to the pavement batch.
// Compress the decorative relief into the flat render band: no floor or body.
import { makeCampusProps } from './site05.mjs';
import { emitSurface, intersectSurface } from '../north-walkway-surface.js';
import { WALKWAY_COLORS as C } from '../north-walkway-layout.js';
import { FLAT_GROUND_Y as G } from '../flat-ground-surface.js';

const cover=makeCampusProps([{type:'manhole-round'}],'far');
const tops=[];
for(let i=0;i<cover.indices.length;i+=3){
  const ids=cover.indices.slice(i,i+3);
  if(!ids.every(j=>cover.normals[j*3+1]>.999)) continue;
  const vertices=ids.map(j=>cover.positions.slice(j*3,j*3+3));
  if(vertices[0][1]<=-.005) continue; // Hidden lower cap has no visual ownership.
  const h=vertices[0][1];
  // Reuse the three existing plaza tones; the renderer admits exactly five
  // shared material owners for all north paving and must not gain draws.
  const color=h===0?C.plaza:h<-.002?C.metal:C.joint;
  tops.push({vertices,color,y:G.DETAIL+.0018+h*.5});
}
export function fillPlazaManhole(b,s,center){
  for(const {vertices,color,y} of tops){
    const ring=vertices.map(([x,,z])=>({x:x+center.x,z:z+center.z}));
    for(const mask of s.rings){
      const cut=intersectSurface(ring,mask);
      if(cut.length)emitSurface(b,color,cut,y);
    }
  }
}

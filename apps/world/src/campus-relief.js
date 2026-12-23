// Each nonzero grid vertex belongs to one mapped green area. Both triangles
// follow the SW–NE diagonal. The perimeter blends into the adjacent fixed grade.
import { RELIEF_PATCHES, RELIEF_SPACING as spacing } from './campus-relief-grid.js';

const key=(i,j)=>i*65536+j;
const heights=new Map();
const source=new Map();
const MAX_FINE_GRADE_ADJUSTMENT=.065;
const cells=new Map();
for(const {way,rows} of RELIEF_PATCHES){
  for(const [j,first,...samples] of rows)for(const [offset,centiWU] of samples.entries()){
    if(!centiWU)continue;
    const i=first+offset;
    source.set(key(i,j),{way,x:i,z:j,y:centiWU/100});
    for(const x of [i-1,i])for(const z of [j-1,j])cells.set(key(x,z),{x,z,way});
  }
}
// Polish sampled green areas only. Mask boundaries and flat (zero) route
// vertices are immutable. A single non-iterated, bounded pass smooths abrupt
// neighbouring samples without bleeding heights across separate green areas.
for(const [id,{way,x,z,y}] of source){
  const mean=[[x-1,z],[x+1,z],[x,z-1],[x,z+1]]
    .map(([i,j])=>source.get(key(i,j)))
    .reduce((sum,n)=>sum+(n?.way===way?n.y:y),0)/4;
  const delta=Math.max(-MAX_FINE_GRADE_ADJUSTMENT,
    Math.min(MAX_FINE_GRADE_ADJUSTMENT,(mean-y)*.26));
  heights.set(id,y+delta);
}
const vertex=(i,j)=>heights.get(key(i,j))??0;
export function campusReliefHeight(x,z){
  const sx=x/spacing,sz=z/spacing,i=Math.floor(sx),j=Math.floor(sz);
  if(!cells.has(key(i,j)))return 0;
  const u=sx-i,v=sz-j,sw=vertex(i,j),ne=vertex(i+1,j+1);
  return u>=v ? sw*(1-u)+vertex(i+1,j)*(u-v)+ne*v
              : sw*(1-v)+vertex(i,j+1)*(v-u)+ne*u;
}
// Central-difference normals are shared by all triangles at each vertex.
export function campusReliefNormal(x,z){
  const dx=campusReliefHeight(x+spacing,z)-campusReliefHeight(x-spacing,z);
  const dz=campusReliefHeight(x,z+spacing)-campusReliefHeight(x,z-spacing);
  const len=Math.hypot(dx,2*spacing,dz);
  return [-dx/len,2*spacing/len,-dz/len];
}
export function forEachReliefTriangle(emit){
  const point=(i,j)=>[i*spacing,vertex(i,j),j*spacing];
  for(const {x,z,way} of cells.values()){
    const sw=point(x,z),nw=point(x,z+1),ne=point(x+1,z+1),se=point(x+1,z);
    if(sw[1]||nw[1]||ne[1])emit(way,sw,nw,ne);
    if(sw[1]||ne[1]||se[1])emit(way,sw,ne,se);
  }
}

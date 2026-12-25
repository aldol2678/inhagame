// Collision uses the same footprint as rendering, including concave setbacks.
import { triangulatePolygon } from './reality-adapter.js';
const dot = (a,b) => a.x*b.x+a.z*b.z;
function edges(polygon) {
  const area = polygon.reduce((s,p,i)=>{const q=polygon[(i+1)%polygon.length];return s+p.x*q.z-q.x*p.z},0);
  return polygon.map((a,i)=>{
    const b=polygon[(i+1)%polygon.length],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    return {a,b,length,t:{x:dx/length,z:dz/length},n:{x:(area>0?dz:-dz)/length,z:(area>0?-dx:dx)/length}};
  });
}
// Keep the previous path for nonstandard/invalid geometry. The normal campus
// footprints are finite numeric coordinate arrays; no cached state is retained.
function overlapViaEdges(x,z,polygon,radius) {
  let inside=false;
  for(const {a,b,t,length} of edges(polygon)) {
    if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
    const u=Math.max(0,Math.min(length,(x-a.x)*t.x+(z-a.z)*t.z));
    if(Math.hypot(x-a.x-u*t.x,z-a.z-u*t.z)<radius)return true;
  }
  return inside;
}
export function polygonOverlap(x,z,polygon,radius=0) {
  if(!Array.isArray(polygon)||Object.getPrototypeOf(polygon)!==Array.prototype)return overlapViaEdges(x,z,polygon,radius);
  // Validate the whole footprint before early exits. Unusual geometry uses
  // the old path (including its errors). Coordinates may change between calls.
  for(let i=0;i<polygon.length;i++){
    const p=polygon[i];
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return overlapViaEdges(x,z,polygon,radius);
  }
  let inside=false;
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length];
    if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const tx=dx/length,tz=dz/length;
    const u=Math.max(0,Math.min(length,(x-a.x)*tx+(z-a.z)*tz));
    // Keep Math.hypot and strict <: sqrt / <= changes exact contact decisions.
    if(Math.hypot(x-a.x-u*tx,z-a.z-u*tz)<radius)return true;
  }
  return inside;
}
export function moveAroundPolygons(position,dx,dz,obstacles,{radius,footOffset,headOffset}) {
  let p={x:position.x,z:position.z},v={x:dx,z:dz};
  for(let pass=0;pass<4&&Math.hypot(v.x,v.z)>1e-7;pass++) {
    let hit=null;
    const consider=(time,n)=>{if(time>=-1e-8&&time<=1&&dot(v,n)<-1e-8&&(!hit||time<hit.time))hit={time:Math.max(0,time),n}};
    // Conservative swept AABB: all possible hits (edge or rounded corner)
    // must be within radius of this pass's segment. The small tolerance also
    // covers the existing 0.00001 collision normal nudge.
    const sweepSkin=radius+0.0001;
    const minX=Math.min(p.x,p.x+v.x)-sweepSkin,maxX=Math.max(p.x,p.x+v.x)+sweepSkin;
    const minZ=Math.min(p.z,p.z+v.z)-sweepSkin,maxZ=Math.max(p.z,p.z+v.z)+sweepSkin;
    for(const box of obstacles) {
      if(position.y-footOffset>=box.maxY-.001||position.y+headOffset<=box.minY+.001)continue;
      // Do not cache polygon bounds: editable/test geometry may mutate in place.
      // This early rejection changes only work performed, not collision geometry.
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      for(const point of box.polygon) {
        left=Math.min(left,point.x);right=Math.max(right,point.x);
        bottom=Math.min(bottom,point.z);top=Math.max(top,point.z);
      }
      if(right<minX||left>maxX||top<minZ||bottom>maxZ)continue;
      for(const {a,t,n,length}of edges(box.polygon)) {
        const relative={x:p.x-a.x,z:p.z-a.z},distance=dot(relative,n),speed=dot(v,n);
        if(distance>=radius-1e-7&&speed<0) {
          const time=(radius-distance)/speed,u=dot(relative,t)+time*dot(v,t);
          if(u>=0&&u<=length)consider(time,n);
        }
        // Rounded corners avoid false AABB corners and allow sliding around rotated buildings.
        const A=dot(v,v),B=2*dot(relative,v),C=dot(relative,relative)-radius*radius,D=B*B-4*A*C;
        if(C>=-1e-7&&D>=0) {
          const time=(-B-Math.sqrt(D))/(2*A),nx=relative.x+time*v.x,nz=relative.z+time*v.z,len=Math.hypot(nx,nz);
          if(len>0)consider(time,{x:nx/len,z:nz/len});
        }
      }
    }
    if(!hit){p.x+=v.x;p.z+=v.z;break;}
    p.x+=v.x*hit.time+hit.n.x*.00001;p.z+=v.z*hit.time+hit.n.z*.00001;
    v={x:v.x*(1-hit.time),z:v.z*(1-hit.time)};
    const into=dot(v,hit.n);v.x-=Math.min(0,into)*hit.n.x;v.z-=Math.min(0,into)*hit.n.z;
  }
  return p;
}
const cache=new WeakMap();
export function polygonCameraFraction(from,to,body) {
  let triangles=cache.get(body);
  if(!triangles){const ids=triangulatePolygon(body.polygon);triangles=[];for(let i=0;i<ids.length;i+=3)triangles.push(ids.slice(i,i+3).map(id=>body.polygon[id]));cache.set(body,triangles)}
  let nearest=1;
  for(const triangle of triangles) {
    const planes=edges(triangle).map(({a,n})=>({n:[n.x,0,n.z],limit:dot(a,n)+.35}));
    planes.push({n:[0,1,0],limit:body.maxY+.35},{n:[0,-1,0],limit:-body.minY});
    let enter=0,leave=1;
    for(const {n,limit}of planes){const start=n.reduce((s,v,i)=>s+v*from[i],0)-limit,delta=n.reduce((s,v,i)=>s+v*(to[i]-from[i]),0);
      if(Math.abs(delta)<1e-9){if(start>0){enter=2;break}}else if(delta<0)enter=Math.max(enter,-start/delta);else leave=Math.min(leave,-start/delta);
    }
    if(enter<=leave&&enter<=1&&leave>=0)nearest=Math.min(nearest,Math.max(.06,enter-.025));
  }
  return nearest;
}

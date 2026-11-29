import { fillLegacyGateGround } from './main-gate-surface-ownership.js';
import { FacilityMeshBatch } from './facility-mesh-batch.js';
import { LIBRARY_BANK_CELLS, LIBRARY_ROUTE_CELLS, LIBRARY_ROUTE_GUARDS, LIBRARY_SIDE_RETAINING_FACE } from './library-route-layout.js';

function fillLibraryStoneFace(batch,a,b){
  const length=Math.hypot(b.x-a.x,b.z-a.z),height=a.y+.045;
  const point=(d,h)=>[a.x+(b.x-a.x)*d/length,h,a.z+(b.z-a.z)*d/length];
  const joint=(color,d0,d1,h0,h1)=>batch.quad(color,point(d0,h0),point(d1,h0),point(d1,h1),point(d0,h1));
  joint('#a19b8c',0,length,0,height-.055);
  const colors=['#bcb6a9','#c0baad','#b5aea1','#c5bfb1'];
  // A small positive depth puts ashlar panels in front of the continuous mortar.
  const ox=(a.z-b.z)/length*.021,oz=(b.x-a.x)/length*.021;
  const ashlar=(d,h)=>{const p=point(d,h);return [p[0]+ox,p[1],p[2]+oz];};
  for(let row=0;row<6;row++){
    const y=(height-.055)*row/6;
    for(let x=(row%2-1)*.36,i=0;x<length;x+=.72,i++){
      const x0=Math.max(0,x+.014),x1=Math.min(length,x+.706);
      if(x1-x0<.033)continue;
      const y0=y+.015,y1=y+(height-.055)/6-.016;
      batch.quad(colors[(row+i*3)%4],ashlar(x0,y0),ashlar(x1,y0),ashlar(x1,y1),ashlar(x0,y1));
    }
  }
  joint('#d0cabd',0,length,height-.055,height);
}

export function buildLibraryRoute(root){
  const b=new FacilityMeshBatch(),top=p=>[p.x,p.y+.045,p.z],base=p=>[p.x,0,p.z];
  for(const q of LIBRARY_BANK_CELLS){
    const [a,c,d,e]=q.polygon;
    for(const vertices of [[a,c,d],[a,d,e]]){
      const [p,r,s]=vertices;
      if((r.z-p.z)*(s.x-p.x)-(r.x-p.x)*(s.z-p.z)<0)vertices.reverse();
      b.triangle('#718458',...vertices.map(p=>[p.x,p.y+.03,p.z]));
    }
  }
  for(const q of LIBRARY_ROUTE_CELLS){
    // This level approach is superseded by the editor-owned gate apron.
    if(q.line==='main_gate_walk_link'){
      fillLegacyGateGround(b,'#b5b2a4',q.polygon,.045);
      continue;
    }
    const [a,c,d,e]=q.polygon;
    // Preserve the physics diagonal even when a mitered slope is not planar.
    for(const vertices of [[a,c,d],[a,d,e]]){
      const [p,q,r]=vertices;
      if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0)vertices.reverse();
      b.triangle('#b5b2a4',...vertices.map(top));
    }
    for(const [p,r] of [[a,c],[d,e]]){
      if(p===LIBRARY_SIDE_RETAINING_FACE.b && r===LIBRARY_SIDE_RETAINING_FACE.a){
        fillLibraryStoneFace(b,r,p);
        continue;
      }
      b.quad('#aaa99d',base(p),base(r),top(r),top(p));
      b.quad('#aaa99d',base(r),base(p),top(p),top(r));
    }
  }
  for(const q of LIBRARY_ROUTE_GUARDS){
    const p=(v,h)=>[v.x,v.y+h,v.z];
    b.tube('#c1c5bf',p(q.a,.05),p(q.a,.5),.025,6);
    for(const h of [.25,.5])b.tube('#c1c5bf',p(q.a,h),p(q.b,h),.027,6);
  }
  b.finish(root,'library_gate_route');
}

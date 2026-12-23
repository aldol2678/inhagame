// Campus Route Kit: engine-independent procedural geometry. Coordinate unit: m. Y up.
export const variants=Object.freeze(['rail-flat','rail-slope','rail-corner','bollard-round','bollard-square','sign']);
const r2=Math.PI*2;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,t)=>a.map(v=>v*t);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const len=Math.hypot(...a);if(len<1e-12)throw Error('degenerate geometry');return mul(a,1/len)};
const col=a=>[...a.map(v=>Math.round(255*(v<.04045?v/12.92:((v+.055)/1.055)**2.4))),255];
const steel=col([.53,.59,.56]), base=col([.44,.49,.46]), dark=col([.23,.27,.28]), yellow=col([.85,.70,.23]);
const blue=col([.16,.31,.36]), rim=col([.22,.34,.38]);
function rings(tri,centers,rings,paint,ns){
 const count=rings[0].length;
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<count;i++){
  const q=(i+1)%count,a=rings[j][i],b=rings[j][q],c=rings[j+1][q],d=rings[j+1][i];
  const out=add(sub(a,centers[j]),sub(b,centers[j]));
  const dye=typeof paint==='function'?paint(j,i):paint,n=ns;
  tri(a,b,c,out,dye,n&&[n[j][i],n[j][q],n[j+1][q]]);
  tri(a,c,d,out,dye,n&&[n[j][i],n[j+1][q],n[j+1][i]]);
 }
 for(const j of [0,rings.length-1]){
  const out=sub(centers[j],centers[j===0?1:j-1]),r=rings[j],dye=typeof paint==='function'?paint(Math.max(0,j-1),0):paint;
  for(let i=1;i<count-1;i++)tri(r[0],r[i],r[i+1],out,dye);
 }
}
function tube(tri,pts,radius,sides,color,smooth=true){
 // Parallel transport keeps ring orientation coherent through the corner.
 let u;
 const normals=pts.map((p,i)=>{
  const tangent=unit(sub(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)]));
  if(!u||Math.abs(dot(u,tangent))>.99)u=Math.abs(tangent[2])<.8?[0,0,1]:[1,0,0];
  u=unit(sub(u,mul(tangent,dot(u,tangent))));
  const v=cross(tangent,u);
  return Array.from({length:sides},(_,n)=>add(mul(u,Math.cos(r2*n/sides)),mul(v,Math.sin(r2*n/sides))));
 });
 rings(tri,pts,pts.map((p,i)=>normals[i].map(n=>add(p,mul(n,Array.isArray(radius)?radius[i]:radius)))),color,smooth?normals:null);
}
function stack(tri,profile,verts,color,x=0,z=0,smooth=false){
 const p=profile.map(([y])=>[x,y,z]);
 const n=p.map(()=>verts.map(([a,b])=>unit([a,0,b])));
 const rs=profile.map(([y,w,d=w])=>verts.map(([a,b])=>[x+w*a,y,z+d*b]));
 rings(tri,p,rs,color,smooth?n:null);
}
const shape=n=>Array.from({length:n},(_,i)=>[Math.cos(r2*i/n),Math.sin(r2*i/n)]);
const square=[[-1,-1],[-1,1],[1,1],[1,-1]];
const chamfer=[[-.82,-1],[-1,-.82],[-1,.82],[-.82,1],[.82,1],[1,.82],[1,-.82],[.82,-1]];
const lift=(p,d)=>[p[0],p[1]+d,p[2]];
export function railPath(type){
 if(type==='rail-flat')return [[-.475,0,0],[.475,0,0]];
 if(type==='rail-slope')return [[-.90,0,0],[.90,.32,0]];
 if(type==='rail-corner')return [[-.85,0,-.52],[.34,0,-.52],[.54,0,-.52],[.61,0,-.5],[.65,0,-.43],[.65,0,.54]];
 throw new RangeError('unknown railing');
}
function rail(tri,type,near){
 const p=railPath(type), n=near?10:5;
 const post=type==='rail-corner'?[p[0],p.at(-3),p.at(-1)]:p;
 const rise=type==='rail-flat'?.61:.84,rad=.031;
 const line=p.map(q=>lift(q,rise));
 if(near){ // Small bent returns over the end posts.
  line.unshift(lift(line[0],-.035));line.push(lift(line.at(-1),-.035));
 }
 tube(tri,line,rad,n,steel);
 for(const q of post){
  tube(tri,[lift(q,.008),lift(q,rise-.008)],.026,n,steel);
  if(near)stack(tri,[[q[1],.052],[q[1]+.014,.052]],chamfer,base,q[0],q[2]);
 }
}
function bollard(tri,type,near){
 const rnd=type==='bollard-round';
 const ext=rnd?.055:.060,band=rnd?.058:.061,h=rnd?.43:.52,low=rnd?.31:.365,high=rnd?.36:.455;
 const v=rnd?shape(near?12:6):near?chamfer:square;
 const p=near?[[0,ext],[.026,ext],[low,ext],[low+.002,band],[high-.002,band],[high,ext],[h-.012,ext],[h,ext*.91]]:[[0,ext],[low,band],[high,band],[h,ext]];
 stack(tri,p,v,j=>((near&&j>=2&&j<=4)||(!near&&j===1))?yellow:dark,0,0,rnd);
}
export function iiacLabel({x=0,z=0}={}){
 return {label:'↑ 후문    하이테크센터 →',center:{x,z:z-.188},outward:{x:0,z:-1},width:2.15,bottom:1.25,top:1.55};
}
function sign(tri,near){
 const n=near?12:6;
 stack(tri,near?[[0,.10],[.04,.10],[1.38,.10],[1.44,.089]]:[[0,.10],[1.44,.10]],shape(n),dark,0,0,true);
 // Panel is extruded on Z; the label is never baked into this mesh.
 const corners=near?[[-1.14,1.19],[1.14,1.19],[1.17,1.22],[1.17,1.58],[1.14,1.61],[-1.14,1.61],[-1.17,1.58],[-1.17,1.22]]:[[-1.17,1.19],[1.17,1.19],[1.17,1.61],[-1.17,1.61]];
 const zs=near?[-.185,-.171,-.106,-.095]:[-.185,-.095];
 const points=zs.map((z,j)=>corners.map(([x,y])=>[x*(near&&(j===0||j===zs.length-1)?.985:1),1.4+(y-1.4)*(near&&(j===0||j===zs.length-1)?.92:1),z]));
 rings(tri,zs.map(z=>[0,1.4,z]),points,(j,i)=>near&&j===1?rim:blue);
}
export function makeRouteProps(placements,lod='near'){
 if(!['near','far'].includes(lod))throw RangeError('unknown LOD');
 const positions=[],normals=[],colors=[],indices=[];
 for(const {type,x=0,y=0,z=0,scale=1,yaw=0} of placements){
  if(!variants.includes(type)||![x,y,z,scale,yaw].every(Number.isFinite)||scale<=0)throw RangeError('invalid placement');
  const near=lod==='near',c=Math.cos(yaw),s=Math.sin(yaw),rotate=([a,b,d])=>[a*c+d*s,b,-a*s+d*c];
  function tri(a,b,c,out,dye,ns){
   let n=unit(cross(sub(b,a),sub(c,a)));
   if(dot(n,out)<0){[b,c]=[c,b];n=mul(n,-1);if(ns)ns=[ns[0],ns[2],ns[1]];}
   for(const [i,p] of [a,b,c].entries()){
    indices.push(positions.length/3);positions.push(...add(mul(rotate(p),scale),[x,y,z]));
    normals.push(...rotate(ns?.[i]??n));colors.push(...dye);
   }
  }
  if(type.startsWith('rail'))rail(tri,type,near);else if(type.startsWith('bollard'))bollard(tri,type,near);else sign(tri,near);
 }
 return {positions,normals,colors,indices,triangles:indices.length/3};
}

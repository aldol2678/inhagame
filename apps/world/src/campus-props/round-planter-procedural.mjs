// Plausible low-profile planter derived from the Inha campus field reference.
// Local axes: XZ ground, Y up. No engine import or textures in this generator.
const TAU=Math.PI*2;
const concretePalette=[[.53,.51,.46],[.63,.61,.55],[.57,.55,.49],[.45,.43,.38]];
const near={edges:24,clumps:14,lobes:6},far={edges:12,clumps:8,lobes:5};
const linear=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
function tint(rgb,delta) {
 return [...rgb.map(v=>Math.round(255*linear(Math.max(0,Math.min(1,v+delta))))),255];
}
function rng(seed) {
 let v=seed>>>0;
 return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};
}
function normal(a,b,c) {
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z);
 if(!l)throw new Error('zero-area planter triangle');
 return [x/l,y/l,z/l];
}
export function buildPlanterBatch(placements, lod='near') {
 if(lod!=='near'&&lod!=='far')throw new Error('invalid planter LOD');
 const {edges,clumps,lobes}=lod==='near'?near:far;
 const positions=[],normals=[],colors=[],indices=[];
 for(const {x=0,y=0,z=0,yaw=0,scale=1,seed=1} of placements) {
  if(![x,y,z,yaw,scale,seed].every(Number.isFinite) || scale<=0)
    throw new Error('invalid planter placement');
  const rand=rng(seed),cs=Math.cos(yaw),sn=Math.sin(yaw);
  const dir=([a,b,c])=>[a*cs+c*sn,b,-a*sn+c*cs];
  function triangle(a,b,c,shade,smooth) {
   const n=normal(a,b,c),start=positions.length/3;
   for(const [i,p] of [a,b,c].entries()){
    const q=dir(p);
    positions.push(q[0]*scale+x,q[1]*scale+y,q[2]*scale+z);
    normals.push(...dir(smooth?.[i]??n));
    colors.push(...shade);
   }
   indices.push(start,start+1,start+2);
  }
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  const circle=(r,h,a)=>[r*Math.cos(a),h,r*Math.sin(a)];
  for(let i=0;i<edges;i++) {
   const a=TAU*i/edges,b=TAU*(i+1)/edges;
   const f=.015*Math.sin(a*3+.4)+.009*Math.sin(a*11+seed);
   const profile=[[1.45,0],[1.46,.49],[1.43,.53],[1.31,.53],[1.29,.42]];
   const p=profile.map(([r,h])=>circle(r,h,a)),q=profile.map(([r,h])=>circle(r,h,b));
   for(let j=0;j<4;j++) {
    const color=tint(concretePalette[j],f);
    const ns=j===0?[radial(a),radial(a),radial(b),radial(b)]:null;
    triangle(p[j],p[j+1],q[j+1],color,ns&&[ns[0],ns[1],ns[2]]);
    triangle(p[j],q[j+1],q[j],color,ns&&[ns[0],ns[2],ns[3]]);
   }
   triangle([0,0,0],p[0],q[0],tint(concretePalette[3],0));
   triangle([0,.42,0],q[4],p[4],tint([.30,.26,.20],0));
  }
  const phase=rand()*.25;
  for(let k=0;k<clumps;k++) {
   const a=TAU*k/clumps+phase+(rand()-.5)*.075;
   const mid=.95+(rand()-.5)*.083, cx=mid*Math.cos(a),cz=mid*Math.sin(a);
   const top=.766+(rand()-.5)*.112,green=rand();
   const rgb=green<.28?[.43,.40,.235]:green<.68?[.34,.39,.23]:[.39,.43,.24];
   const wide=lod==='near'?.301:.425;
   const radialWidth=.277+(rand()-.5)*.035, tangentWidth=wide+(rand()-.5)*.05;
   const apex=[cx+(rand()-.5)*.058,top,cz+(rand()-.5)*.058];
   const corners=Array.from({length:lobes},(_,i)=>{
    const b=TAU*i/lobes+k*.87, wave=.94+rand()*.12;
    return [Math.cos(b)*radialWidth*wave,Math.sin(b)*tangentWidth*wave,rand()];
   });
   const point=([u,v,t],size,height)=>[cx+size*(u*Math.cos(a)-v*Math.sin(a)),height+t*.027,cz+size*(u*Math.sin(a)+v*Math.cos(a))];
   for(let i=0;i<lobes;i++) {
    const j=(i+1)%lobes;
    const a0=point(corners[i],.73,.405),b0=point(corners[j],.73,.405);
    const a1=point(corners[i],1,.565+(top-.77)*.45),b1=point(corners[j],1,.565+(top-.77)*.45);
    const shade=tint(rgb,-.036+(rand()-.5)*.052);
    triangle(a0,a1,b1,shade);triangle(a0,b1,b0,shade);
    triangle(a1,apex,b1,tint(rgb,.038+(rand()-.5)*.047));
   }
  }
 }
 return {positions,normals,colors,indices,triangles:indices.length/3};
}

import { stairTreadHeight } from './stair-profile.js';
import { FacilityMeshBatch } from './facility-mesh-batch.js';
import { MAIN_HALL_APPROACH as H, HALL_STAIR_FLIGHTS as flights,
  HALL_TERRACE_PROFILE as profile, hallPoint, hallApproachHeight } from './main-hall-approach.js';

// Clipped round evergreens in small, uneven groups; all stay on the
// existing center shelves. No changes to stair or support geometry.
export const HALL_TOPIARY=Object.freeze([
 [-4.95,2.59,.48,.92],[-3.94,2.83,.54,1.31],[-2.93,2.53,.38,.66],
 [-1.22,4.20,.39,.61],[-.32,4.34,.52,.98],[.81,4.29,.40,.57],
 [2.22,2.69,.47,1.08],[3.35,2.71,.58,1.43],[4.49,2.51,.42,.73],[4.83,4.23,.38,.54]
].map(([u,v,r,h])=>Object.freeze({u,v,r,h})));
const greens=['#52683f','#5e7448','#6b7e4d'];
function topiaryLobe(batch,color,center,s,phase){
 const [x,y,z]=center,[w,h,d]=s;
 const levels=[-.76,-.34,.18,.61,.86],radii=[.60,.93,1,.79,.47];
 const rings=levels.map((t,j)=>Array.from({length:10},(_,i)=>{
   const a=i*Math.PI/5+phase, r=radii[j]*(1+.06*Math.sin(a*3+phase));
   return [x+w*r*Math.cos(a),y+h*t,z+d*r*Math.sin(a)];
 }));
 for(let i=0;i<10;i++){
   const j=(i+1)%10;
   batch.triangle(color,[x,y-h,z],rings[0][i],rings[0][j]);
   for(let k=1;k<rings.length;k++)batch.quad(color,rings[k-1][i],rings[k][i],rings[k][j],rings[k-1][j]);
   batch.triangle(color,[x,y+h,z],rings.at(-1)[j],rings.at(-1)[i]);
 }
}

export function fillHallStairs(batch) {
  const p=(u,v,y)=>{const q=hallPoint(u,v);return [q.x,y,q.z];};
  const tri=(mat,a,b,c)=>{
    if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0)batch.triangle(mat,a,c,b);
    else batch.triangle(mat,a,b,c);
  };
  const top=(mat,a,b,c,d)=>{tri(mat,a,b,c);tri(mat,a,c,d);};
  const strip=(mat,l,r,v,w,a,b=a)=>top(mat,p(l,v,a),p(r,v,a),p(r,w,b),p(l,w,b));
  const tread='#d2cfc2',face='#9e9b90',grass='#84905e',stone=['#706d60','#8a8172','#989081'];
  const lo=flights[0],hi=flights[1],innerL=lo.u+lo.width/2,innerR=hi.u-hi.width/2;
  const outerL=lo.u-lo.width/2,outerR=hi.u+hi.width/2;
  const depth=H.run/H.steps;
  strip(tread,outerL,outerR,0,H.landing,H.height);
  for(const flight of flights){
    const l=flight.u-flight.width/2,r=flight.u+flight.width/2;
    for(let i=0;i<H.steps;i++){
      const v=H.landing+i*depth,w=H.landing+(i+1)*depth;
      const y=stairTreadHeight(H,(v+w)/2),bottom=H.height*(H.steps-i-1)/H.steps;
      strip(tread,l,r,v,w,y);
      batch.quad(face,p(l,w,bottom),p(l,w,y),p(r,w,y),p(r,w,bottom));
    }
  }
  // Grass shelves and short rock faces occupy the space between the separate flights.
  for(let k=1;k<profile.length;k++){
    const [[v,y],[w,z]]=profile.slice(k-1,k+1);
    if(k>1 && (y>0||z>0)){
      if(y===z)strip(grass,innerL,innerR,v,w,y);
      else{
        const count=20;
        const edge=(j,t)=>innerL+(innerR-innerL)*j/count+
          (j>0&&j<count?.19*Math.sin(j*1.91+k+t*2.7):0);
        for(let j=0;j<count;j++){
          const a=edge(j,0),b=edge(j+1,0),c=edge(j+1,1),d=edge(j,1);
          const frac=i=>.38+.17*Math.sin(i*1.63+k*.69)+.06*Math.cos(i*2.8);
          const join=(l,r,i)=>{const t=frac(i);return p(l+(r-l)*t,v+(w-v)*t,y+(z-y)*t);};
          const A=join(a,d,j),B=join(b,c,j+1);
          const mat=([0,1,4,8,9,13,18,19].includes((j+k*3)%count))?grass:stone[(j*7+k+(j%4===0?1:0))%stone.length];
          top(grass,p(a,v,y),p(b,v,y),B,A);
          top(mat,A,B,p(c,w,z),p(d,w,z));
        }
      }
    }
    for(const [inner,outer] of [[outerL,-H.bankExtent],[outerR,H.bankExtent]]){
      const a=p(inner,v,y),b=p(outer,v,0),c=p(inner,w,z),d=p(outer,w,0);
      if(y>0)tri(grass,a,b,c);
      if(z>0)tri(grass,b,d,c);
    }
  }
  // Close step sides with stone without changing the tread or bank support.
  const breaks=[...new Set([...profile.slice(1).map(([v])=>v),...Array.from({length:H.steps+1},(_,i)=>H.landing+i*depth)])].sort((a,b)=>a-b);
  for(const [u,side] of [[outerL,-1],[innerL,1],[innerR,-1],[outerR,1]]){
    for(let i=1;i<breaks.length;i++){
      const v=breaks[i-1],w=breaks[i];
      if(w-v<1e-7)continue;
      const a=hallPoint(u+side*1e-6,v),b=hallPoint(u+side*1e-6,w);
      const y=hallApproachHeight(a.x,a.z),z=hallApproachHeight(b.x,b.z),h=stairTreadHeight(H,(v+w)/2);
      if(Math.abs(y-h)+Math.abs(z-h)<1e-7)continue;
      const corners=[p(u,v,h),p(u,w,h),p(u,w,z),p(u,v,y)];
      batch.quad('#827969',...corners);
      batch.quad('#827969',...corners.reverse());
    }
  }
  for(const [i,{u,v,r,h}] of HALL_TOPIARY.entries()){
    const {x,z}=hallPoint(u,v),y=hallApproachHeight(x,z),tall=h>.96,lean=(i%2?1:-1)*r*.15;
    batch.tube('#746551',[x,y-.035,z],[x+lean,y+h*.71,z],r*.12,5);
    topiaryLobe(batch,greens[i%3],[x,y+h*.40,z],[r,h*.33,r*.84],i*.5);
    if(tall){
      topiaryLobe(batch,greens[(i+2)%3],[x+lean,y+h*.78,z],[r*.70,h*.25,r*.68],i*.5+.22);
      topiaryLobe(batch,greens[(i+1)%3],[x-lean*1.65,y+h*.51,z+r*.19],[r*.63,h*.22,r*.64],i*.5+.53);
    }else{
      topiaryLobe(batch,greens[(i+1)%3],[x+lean,y+h*.64,z],[r*.77,h*.30,r*.76],i*.5+.33);
    }
  }
  return batch;
}
export function buildHallStairs(root){
  fillHallStairs(new FacilityMeshBatch()).finish(root,'hall_grand_stair');
}

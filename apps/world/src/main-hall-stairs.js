import { stairTreadHeight } from './stair-profile.js';
import { FacilityMeshBatch } from './facility-mesh-batch.js';
import { MAIN_HALL_APPROACH as H, HALL_STAIR_FLIGHTS as flights,
  HALL_TERRACE_PROFILE as profile, hallPoint, hallApproachHeight } from './main-hall-approach.js';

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
          const mat=stone[(j*7+k)%stone.length];
          top(mat,p(a,v,y),p(b,v,y),p(c,w,z),p(d,w,z));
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
  for(const [j,u] of [-4.5,-2.7,-.7,1.55,3.8,4.75].entries()){
    const v=j%3===0?2.62:4.23,q=hallPoint(u,v),y=hallApproachHeight(q.x,q.z);
    batch.crown(j%2?'#65784d':'#617148',[q.x,y+.19,q.z],[j%2?.86:1.06,.44,.72]);
  }
  return batch;
}
export function buildHallStairs(root){
  fillHallStairs(new FacilityMeshBatch()).finish(root,'hall_grand_stair');
}

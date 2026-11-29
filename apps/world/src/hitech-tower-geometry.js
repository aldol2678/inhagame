import { roadFrame } from './campus-road-layout.js';
import { streetSign } from './street-sign-layout.js';

// The university's campus guide records floors B1 through 15. Street imagery
// shows the high wing at the east end of the lower block; this roof outline
// and height are visual game-scale estimates, not survey measurements.
export const HITECH_TOWER=Object.freeze({totalFloors:15,top:30.6,lowU:1.15,highU:14.6,lowV:.62,highV:10.72});
const C=Object.freeze({stone:'#d2cfc6',glass:'#567883',recess:'#40575e',mullion:'#a7a8a0',spine:'#dcd9d0',rim:'#c2c2b8'});
export function hitechTowerParts(f){
 const ring=f.rings[0],frame=roadFrame(ring[3],ring[4]),q=HITECH_TOWER;
 return [{id:'bldg_hitech_tower',height:q.top,vertices:[
   frame.at(q.lowU,q.lowV),frame.at(q.highU,q.lowV),
   frame.at(q.highU,q.highV),frame.at(q.lowU,q.highV)
 ]}];
}
const roofClearance=.53, signU=1.22;
function edge(t,i){
 const a=t.vertices[i],b=t.vertices[(i+1)%t.vertices.length],f=roadFrame(a,b);
 return {width:f.length,at:(u,out)=>f.at(u,-out),yaw:-Math.atan2(b.z-a.z,b.x-a.x)*180/Math.PI};
}
export function fillHitechTower(batch,f,t,tier='BASE'){
 const floors=HITECH_TOWER.totalFloors-f.floors;
 const level=(t.height-f.height-roofClearance)/floors;
 for(let i=0;i<4;i++){
   const {width,at,yaw}=edge(t,i);
   const box=(color,u,y,out,w,h,d)=>{const p=at(u,out);batch.box(color,[p.x,y,p.z],[w,h,d],yaw);};
   const left=i===0?2.02:.58,right=width-.6;
   if(tier==='BASE'){
     for(let floor=0;floor<floors;floor++){
       const y=f.height+(floor+.54)*level;
       box(floor%4===2?C.recess:C.glass,(left+right)/2,y,.029,right-left,level*.53,.05);
     }
     box(C.rim,width/2,t.height-.20,.005,width,.39,.20);
     if(i===0)box(C.spine,signU,(t.height+f.height)/2,.034,1.46,t.height-f.height-.56,.09);
   }
   if(tier==='DETAIL'){
     const bays=Math.round((right-left)/1.22);
     for(let n=0;n<=bays;n++){
       const u=left+n*(right-left)/bays;
       box(C.mullion,u,(t.height+f.height-roofClearance)/2,.049,.075,t.height-f.height-roofClearance,.085);
     }
     for(let floor=1;floor<floors;floor++){
       box(C.rim,(left+right)/2,f.height+floor*level,.026,right-left,.055,.065);
     }
   }
 }
 return batch;
}

export function hitechTowerSigns(f,t){
 const {at}=edge(t,0), center=at(signU,.102), towards=at(signU,1);
 const outward={x:towards.x-center.x,z:towards.z-center.z};
 return [...'인하대학교'].map((label,i)=>{
   const top=t.height-1.65-i*1.17;
   return streetSign({id:'hitech_letter_'+i,label,center,outward,width:.94,bottom:top-.88,top});
 });
}

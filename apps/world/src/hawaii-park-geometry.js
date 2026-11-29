// Photo-informed, illustrative dressing. Positions are fitted inside the
// existing park lawn near its approach; they are not survey coordinates.
import {roadviewGroundHeight} from './roadview-layout.js';
import {streetSign} from './street-sign-layout.js';

export const HAWAII_PARK_DRESSING=Object.freeze({
  stone:Object.freeze({x:-58.4,z:-29.4}),
  planter:Object.freeze({x:-51.6,z:-30.1})
});

export function fillHawaiiParkDressing(batch){
  const {stone,planter}=HAWAII_PARK_DRESSING;
  // Aim the lettering toward the existing approach on the southwest edge.
  const yaw=-146*Math.PI/180,n={x:Math.sin(yaw),z:Math.cos(yaw)};
  const ground=roadviewGroundHeight(stone.x,stone.z)+.035;
  batch.box('#8c8b83',[stone.x,ground+.27,stone.z],[2.12,.54,.66],-146);
  batch.box('#666d69',[stone.x,ground+.735,stone.z],[1.77,.39,.49],-146);
  const sign=streetSign({id:'hawaii_park_field_sign',label:'하와이-인하 공원',
    center:{x:stone.x+n.x*.253,z:stone.z+n.z*.253},outward:n,width:1.64,
    bottom:ground+.63,top:ground+.85});

  const y=roadviewGroundHeight(planter.x,planter.z)+.04;
  const ring=(i,r,h)=>[planter.x+Math.cos(i*Math.PI/8)*r,y+h,planter.z+Math.sin(i*Math.PI/8)*r];
  for(let i=0;i<16;i++){
    const j=i+1;
    batch.quad('#a19d8e',ring(i,1.60,0),ring(i,1.60,.31),ring(j,1.60,.31),ring(j,1.60,0));
    batch.quad('#c0baaa',ring(i,1.60,.31),ring(i,1.37,.31),ring(j,1.37,.31),ring(j,1.60,.31));
    batch.quad('#8d8674',ring(j,1.37,.22),ring(j,1.37,.31),ring(i,1.37,.31),ring(i,1.37,.22));
    batch.triangle('#686c48',[planter.x,y+.22,planter.z],ring(j,1.37,.22),ring(i,1.37,.22));
  }
  for(const [dx,dz,h] of [[-.62,.20,.18],[-.24,-.47,.21],[.14,.39,.20],[.55,-.28,.23],[.68,.32,.15]]){
    batch.crown('#798858',[planter.x+dx,y+.24+h*.45,planter.z+dz],[.55,h,.53]);
  }
  return [sign];
}

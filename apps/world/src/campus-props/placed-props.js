// Integrate the far meshes through established owners. No new collision,
// materials, prop roots, textures, or per-frame generation.
import { makeRouteProps } from './route-props.mjs';
import { buildPropBatch } from './campus-props.mjs';
import { buildPlanterBatch } from './round-planter-procedural.mjs';

const identity=p=>p;
function emit(batch,mesh,{x,y,z,yaw=0},palette,deform=identity){
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const at=i=>{
    const [u,h,v]=deform(mesh.positions.slice(i*3,i*3+3));
    return [x+cos*u+sin*v,y+h,z-sin*u+cos*v];
  };
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3);
    batch.triangle(palette(...mesh.colors.slice(a*4,a*4+3)),at(a),at(b),at(c));
  }
}
const route=type=>makeRouteProps([{type}],'far');
const round=route('bollard-round'),square=route('bollard-square'),sign=route('sign');
const bench=buildPropBatch('bench',[{}],'far');
const planter=buildPlanterBatch([{seed:31}],'far');
const axis=(mesh,n)=>mesh.positions.filter((_,i)=>i%3===n);
const benchMaxY=Math.max(...axis(bench,1)),benchZ=axis(bench,2);
const benchMinZ=Math.min(...benchZ),benchMaxZ=Math.max(...benchZ);

export function fillGateBollard(batch,place,kind,metal,yellow){
  const squareFit=kind==='square';
  emit(batch,squareFit?square:round,place,(r,g,b)=>r>b+30?yellow:metal,
    squareFit?([x,y,z])=>[x*.12/.122,y,z*.12/.122]:identity);
}

export function fillWayfindingModel(batch,place,poleHeight){
  // Keep the sign face at z=-.185 so the original z=-.188 lettering stays visible.
  emit(batch,sign,place,(r,g,b)=>b>r+20?'#254854':'#58616a',
    ([x,y,z])=>z>=-.09?[x,y*poleHeight/1.44,z]:[x,y,z]);
}

export function fillBackBenchModel(batch,place,seat,wood,metal){
  // Native anchor: preserve the centreline at z=0 and the exact usable seat top.
  const top=seat.centerY+seat.slatHeight/2-place.y,bottom=top-seat.slatHeight;
  emit(batch,bench,place,(r,g,b)=>r>b+20?wood:metal,([x,y,z])=>[
    x*.55/.807,
    y<=.414?y*bottom/.414:y<=.452?bottom+(y-.414)*seat.slatHeight/.038:top+(y-.452)*(.62-place.y-top)/(benchMaxY-.452),
    z*.23/(z<0?-benchMinZ:benchMaxZ)
  ]);
}

export function fillHawaiiPlanterModel(batch,place){
  const tones=(r,g)=>g>r+2?'#798858':r<24?'#686c48':r>80?'#c0baaa':r>51?'#a19d8e':'#8d8674';
  emit(batch,planter,place,tones,([x,y,z])=>[x*1.60/1.46,y<=.53?y*.31/.53:.31+(y-.53)*.70,z*1.60/1.46]);
}

// Inha World / Main Hall props. Y up, XZ ground, pivot at floor center.
// Pure deterministic geometry. No renderer, network, textures, or per-frame work.
const TAU=Math.PI*2;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>mul(a,1/Math.hypot(...a));
const gray=(r,g,b)=>[r,g,b];
const tint=(rgb,delta=0)=>[...rgb.map(v=>{
 const s=Math.max(0,Math.min(1,v+delta));
 return Math.round(255*(s<=.04045?s/12.92:((s+.055)/1.055)**2.4));
}),255];
function rng(seed){let k=seed>>>0;return ()=>((k=(Math.imul(k,1664525)+1013904223)>>>0)/4294967296);}
const ROCK=[[.50,.45,.38],[.60,.54,.45],[.42,.38,.33],[.55,.54,.48],[.62,.56,.49],[.46,.45,.42],[.66,.61,.54]];

function geometry(tri){
 function face(a,b,c,outward,color,ns){
  if(dot(cross(sub(b,a),sub(c,a)),outward)<0){
   [b,c]=[c,b];if(ns)ns=[ns[0],ns[2],ns[1]];
  }
  tri(a,b,c,color,ns);
 }
 function solidRings(rings,centers,sideColor,capColor=sideColor,smoothNormals=null,closed=false){
  const sides=rings[0].length;
  for(let j=0;j<rings.length-1;j++){
   const a=rings[j],b=rings[j+1];
   for(let i=0;i<sides;i++){
    const k=(i+1)%sides,out=add(sub(a[i],centers[j]),sub(a[k],centers[j]));
    const c=sideColor(j,i),n=smoothNormals;
    face(a[i],b[i],b[k],out,c,n&&[n[j][i],n[j+1][i],n[j+1][k]]);
    face(a[i],b[k],a[k],out,c,n&&[n[j][i],n[j+1][k],n[j][k]]);
   }
  }
  for(const end of (closed?[]:[0,rings.length-1])){
   const out=sub(centers[end],centers[end===0?1:end-1]);
   // Triangle fan over ring vertices, without adding a center vertex.
   for(let i=1;i<sides-1;i++)face(rings[end][0],rings[end][i],rings[end][i+1],out,capColor(end,i));
  }
 }
 function tube(points,radii,sides,color,smooth=true,shade=color){
  const normals=points.map((p,i)=>{
   const v=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]));
   const u=unit(cross(v,Math.abs(v[2])>.90?[0,1,0]:[0,0,1]));
   const w=cross(v,u);
   return Array.from({length:sides},(_,s)=>add(mul(u,Math.cos(TAU*s/sides)),mul(w,Math.sin(TAU*s/sides))));
  });
  const rings=normals.map((ns,i)=>ns.map(n=>add(points[i],mul(n,radii[i]))));
  solidRings(rings,points,()=>color,()=>shade,smooth?normals:null);
 }
 return {solidRings,tube};
}

function stone(g,near,seed){
 const r=rng(seed), picks=a=>a[Math.floor(r()*a.length)];
 const rows=near?4:3;
 function piece(cx,y,halfX,height,halfZ,color,sides,irregular){
  const ys=near&&irregular?[0,.18,.79,1]:[0,1];
  const angle=irregular?(r()-.5)*.085:0;
  const rad=Array.from({length:sides},()=>irregular?.92+r()*.08:1);
  const ridge=Array.from({length:sides},()=>irregular?(r()-.5)*.10:0);
  const centers=ys.map(t=>[cx+(irregular?(r()-.5)*halfX*.09:0),y+t*height,0]);
  const rings=ys.map((t,j)=>Array.from({length:sides},(_,i)=>{
   const a=TAU*i/sides+angle+(sides===4?Math.PI/4:0);
   const cap=(j===0||j===ys.length-1), edge=irregular?(cap?(near?.88:.94):.98):1;
   const [u,w]=sides===6?[[-.95,-.79],[-.19,-1],[.93,-.89],[1,.68],[.20,1],[-.88,.91]][i]:[Math.cos(a)*Math.SQRT2,Math.sin(a)*Math.SQRT2];
   const co=Math.cos(angle),si=Math.sin(angle);
   const xx=sides===6?u*co-w*si:u, zz=sides===6?(u*si+w*co)*.95:w;
   return [
    centers[j][0]+xx*edge*halfX*rad[i],
    y+height*Math.max(0,Math.min(1,t+(irregular&&y>0?ridge[i]:0))),
    zz*edge*halfZ*rad[i]
   ];
  }));
  g.solidRings(rings,centers,(j,i)=>tint(color,(near?[-.045,0,-.018][j]:0)+(i%3-1)*.017),()=>tint(color,.033));
 }
 // Recessed mortar/core prevents holes when viewed end-on; no separate material.
 piece(0,0,1.125,.86,.198,[.29,.27,.24],4,false);
 const heights=near?[.27,.235,.212,.223]:[.31,.30,.33];let y=0;
 for(let row=0;row<rows;row++){
  const count=near?[4,5,4,4][row]:[4,3,4][row];
  const edges=[-1.19];
  for(let j=1;j<count;j++)edges.push(-1.19+j*2.38/count+(r()-.5)*.25+(row%2?.07:-.05));
  edges.push(1.19);
  for(let ix=0;ix<count;ix++){
   const left=edges[ix],right=edges[ix+1],rgb=picks(ROCK);
   piece((left+right)/2,y,(right-left)*.478,heights[row],.288+r()*.029,rgb,near?6:4,true);
  }
  y+=heights[row];
 }
}

function lamp(g,near){
 const steel=tint(gray(.43,.49,.48)), rib=tint(gray(.37,.42,.41)),edge=tint(gray(.52,.58,.57));
 const shade=tint(gray(.39,.44,.43)),milk=tint(gray(.80,.79,.67)),base=tint(gray(.36,.42,.41));
 const disk=(x,y,z,levels,sides,color)=>g.tube(levels.map(([h])=>[x,y+h,z]),levels.map(([,r])=>r),sides,color,true);
 const n=near?10:6;
 disk(0,0,0,[[0,.148],[.041,.146],[.057,.102],[.195,.085],[.225,.064]],n,base);
 disk(0,.18,0,[[0,.067],[2.58,.036]],n,steel);
 if(near)disk(0,2.49,0,[[0,.048],[.08,.048],[.118,.051]],8,edge);
 for(const s of [-1,1]){
  const arc=near?12:6, p=[];
  // Offset small central uprights and mirrored arch. Ribs are based on the field photo.
  p.push([s*.145,2.45,0]);
  for(let i=0;i<=arc;i++){
   const a=Math.PI*(1-i/arc);
   p.push([s*(.55+Math.cos(a)*.405),2.825+Math.sin(a)*.405,0]);
  }
  p.push([s*.955,2.777,0]);
  g.tube(p,p.map(()=>near?.016:.022),near?6:4,steel);
  g.tube([[s*.026,2.59,0],[s*.150,2.59,0]],[.025,.022],near?6:4,rib);
  if(near)g.tube([[s*.032,2.52,0],[s*.147,2.52,0]],[.012,.012],4,rib);
  for(const a of (near?[2.35,1.55,.76]:[1.57])){
   const x=s*(.55+Math.cos(a)*.403),y=2.825+Math.sin(a)*.403;
   g.tube([[s*.15,2.69,0],[x,y,0]],[near?.010:.014,near?.010:.014],4,rib);
  }
  if(near){
   disk(s*.955,2.65,0,[[.065,.044],[.133,.028]],8,steel);
   disk(s*.955,2.644,0,[[0,.125],[.023,.117],[.060,.086],[.095,.052]],10,shade);
   disk(s*.955,2.589,0,[[0,.036],[.018,.075],[.055,.105]],10,milk);
  }else{
   disk(s*.955,2.635,0,[[0,.125],[.126,.031]],6,shade);
   disk(s*.955,2.589,0,[[0,.055],[.047,.104]],6,milk);
  }
 }
}

// A prism along X, with a cross section expressed in [y,z].
function prism(g,x0,x1,profile,rgb,bevelTint=.025){
 const ring=x=>profile.map(([y,z])=>[x,y,z]);
 const center=x=>[x,profile.reduce((s,p)=>s+p[0],0)/profile.length,profile.reduce((s,p)=>s+p[1],0)/profile.length];
 g.solidRings([ring(x0),ring(x1)],[center(x0),center(x1)],(_,i)=>tint(rgb,(i%3-1)*bevelTint),()=>tint(rgb,-.026));
}
function block(g,x0,x1,y0,y1,z0,z1,rgb,b=0){
 const yb=y0+b,yt=y1-b, zl=z0+b,zr=z1-b;
 const s=b?[[yb,z0],[yt,z0],[y1,zl],[y1,zr],[yt,z1],[yb,z1],[y0,zr],[y0,zl]]:[[y0,z0],[y1,z0],[y1,z1],[y0,z1]];
 prism(g,x0,x1,s,rgb);
}
function bench(g,near,seed){
 const rand=rng(seed),steel=[.29,.32,.31],dark=[.24,.27,.27],wood=[.55,.38,.25],tube=tint(steel);
 for(const x of [-.778,.778]){
  const loop=near?[[.217,.020],[.250,.020],[.264,.037],[.217,.389],[.204,.406],[-.179,.406],[-.219,.386],[-.270,.038],[-.251,.020],[.217,.020]]:
    [[.245,.020],[.203,.409],[-.205,.409],[-.266,.020],[.245,.020]];
  const sides=near?5:4;
  // The lower frame is a closed loop with matching endpoints and no internal cap.
  const ns=loop.map(([y,z],i)=>{
   const j=i===loop.length-1?0:i;
   const a=loop[j===0?loop.length-2:j-1],b=loop[j+1];
   const t=unit([0,b[1]-a[1],b[0]-a[0]]);
   return Array.from({length:sides},(_,k)=>add(mul([1,0,0],Math.cos((TAU*k/sides)+(sides===4?Math.PI/4:0))),mul(cross(t,[1,0,0]),Math.sin((TAU*k/sides)+(sides===4?Math.PI/4:0)))));
  });
  const rad=near?.018:.024;
  const centers=loop.map(([z,y])=>[x,y+.006,z]);
  const loops=centers.map((v,i)=>ns[i].map(n=>add(v,mul(n,rad))));
  g.solidRings(loops,centers,()=>tube,()=>tube,ns,true);
  // Small feet sit flush with the floor; ring itself raised imperceptibly to avoid negative Y.
  // Rear stiles lean with the back slats.
  g.tube([[x,.394,-.204],[x,.817,-.303]],[.022,.022],sides,tube,true);
  const arm=near?[[.210,.404],[.210,.520],[.195,.550],[.168,.570],[.116,.573],[-.234,.563]]:[[.211,.405],[.194,.551],[.132,.570],[-.234,.563]];
  g.tube(arm.map(([z,y])=>[x,y,z]),arm.map(()=>.014),sides,tube,true);
  // Separate flat pads align the visual pivot exactly at ground.
  block(g,x-.029,x+.029,0,.019,-.275,-.230,dark);
  block(g,x-.029,x+.029,0,.019,.214,.264,dark);
 }
 if(near){
  for(let i=0;i<5;i++){
   const z=-.182+i*.084;
   block(g,-.763,.763,.420,.452,z,z+.071,wood.map(v=>v+(rand()-.5)*.046),.005);
  }
 }else{
  block(g,-.763,.763,.414,.452,-.182,.002,wood);
  block(g,-.763,.763,.414,.452,.014,.225,[.58,.41,.28]);
 }
 const n=near?4:2;
 for(let i=0;i<n;i++){
  const y=.474+i*(near?.086:.165),h=near?.071:.149,z=-.181-.233*(y-.42);
  const c=wood.map(v=>v+(rand()-.5)*.05),b=near?.005:0;
  const p=b?[[0,-.014],[b,-.019],[h-b,-.019],[h,-.014],[h,.014],[h-b,.019],[b,.019],[0,.014]]:[[0,-.02],[h,-.02],[h,.02],[0,.02]];
  prism(g,-.762,.762,p.map(([v,w])=>[y+v,z+w-.233*v]),c,.014);
 }
 if(near)block(g,-.755,.755,.357,.391,-.133,-.100,dark);
}
function drain(g,near){
 const concrete=[.64,.61,.54],edge=[.70,.67,.60],steel=[.27,.29,.29],deep=[.19,.21,.20],curb=[.60,.57,.52];
 const seg=near?[[-.60,-.215],[-.212,.209],[.212,.60]]:[[-.60,.60]];
 for(const [a,b] of seg)prism(g,a,b,[[.025,.134],[.109,.134],[.13,.154],[.13,.257],[.113,.275],[0,.275],[0,.134]],curb,.018);
 // Continuous support slab, well floor, and concrete apron; none cap the grate above.
 block(g,-.60,.60,0,.014,-.275,.138,deep);
 block(g,-.60,.60,.014,.043,-.275,-.233,edge);
 block(g,-.60,.60,.014,.044,.034,.138,concrete);
 block(g,-.60,-.307,.014,.044,-.233,.034,concrete);
 block(g,.307,.60,.014,.044,-.233,.034,concrete);
 const a=-.307,b=.307,front=-.233,back=.034;
 block(g,a,b,.015,.044,front,front+.045,steel);
 block(g,a,b,.015,.044,back-.062,back,steel);
 const n=near?8:4,step=near?.065:.127,slot=near?.035:.082;
 let start=a;
 for(let i=0;i<n;i++){
  const mid=(i-(n-1)/2)*step,end=mid-slot/2;
  block(g,start,end,.016,.044,front+.045,back-.062,steel);
  start=mid+slot/2;
 }
 block(g,start,b,.016,.044,front+.045,back-.062,steel);
}

export function buildPropBatch(kind,placements,lod='near'){
 if(!['stone','lamp','bench','drain'].includes(kind)||!['near','far'].includes(lod))throw new RangeError('unknown prop or LOD');
 const positions=[],normals=[],colors=[],indices=[];
 for(const {x=0,y=0,z=0,seed=1,scale=1,yaw=0} of placements){
  if(![x,y,z,seed,scale,yaw].every(Number.isFinite)||scale<=0)throw new RangeError('invalid placement');
  const c=Math.cos(yaw),s=Math.sin(yaw),rot=([a,b,d])=>[a*c+d*s,b,-a*s+d*c];
  const g=geometry((a,b,c,color,smooth)=>{
   const axis=cross(sub(b,a),sub(c,a)), length=Math.hypot(...axis);
   if(length<1e-12)throw new Error('zero-area prop triangle');
   const n=mul(axis,1/length);
   for(const [i,p] of [a,b,c].entries()){
    const [u,v,w]=rot(p);
    indices.push(positions.length/3);positions.push(x+u*scale,y+v*scale,z+w*scale);
    normals.push(...rot(smooth?.[i]??n));colors.push(...color);
   }
  });
  ({stone,lamp,bench,drain})[kind](g,lod==='near',seed);
 }
 return {positions,normals,colors,indices,triangles:indices.length/3};
}

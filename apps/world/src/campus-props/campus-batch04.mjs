// Campus Route Kit: engine-independent procedural geometry. Coordinate unit: m. Y up.
const r2=Math.PI*2;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,t)=>a.map(v=>v*t);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const len=Math.hypot(...a);if(len<1e-12)throw Error('degenerate geometry');return mul(a,1/len)};
const col=a=>[...a.map(v=>Math.round(255*(v<.04045?v/12.92:((v+.055)/1.055)**2.4))),255];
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
const lift=(p,d)=>[p[0],p[1]+d,p[2]];
export const propIds=Object.freeze(['rack-u','rack-wave','rack-slot','bin-round','bin-duo','bin-trio','plaque-wall','plaque-post','plaque-tilt']);
const steel=col([.55,.61,.61]),base=col([.38,.44,.43]),graphite=col([.22,.26,.26]),cap=col([.30,.34,.33]),shadow=col([.095,.116,.116]);
const tones=[[.29,.49,.56],[.46,.56,.39],[.65,.51,.28],[.29,.39,.53],[.27,.49,.45]].map(col);
const stone=col([.62,.59,.50]),trip=col([.52,.48,.38]),bronze=col([.63,.51,.32]),inset=col([.20,.25,.26]),edge=col([.34,.39,.39]);
function box(tri,x,y,z,w,h,d,color,bev=0){
 const hw=w/2,hd=d/2,a=Math.min(bev,hw*.8,hd*.8);
 const v=a?[[-hw+a,-hd],[-hw,-hd+a],[-hw,hd-a],[-hw+a,hd],[hw-a,hd],[hw,hd-a],[hw,-hd+a],[hw-a,-hd]]:square.map(([u,v])=>[u*hw,v*hd]);
 const c=[[x,y,z],[x,y+h,z]];
 rings(tri,c,c.map(([x,y,z])=>v.map(([u,v])=>[x+u,y,z+v])),color);
}
function arch(cx,z,r,start,y,n){
 return [[cx-r,start,z],...Array.from({length:n+1},(_,i)=>{
 const a=Math.PI*(1-i/n);return [cx+r*Math.cos(a),y+r*Math.sin(a),z];
 }),[cx+r,start,z]];
}
function rack(tri,type,near){
 const s=near?8:4, n=near?10:4;
 const foot=(x,z)=>box(tri,x,0,z,.15,.012,.18,base,near?.008:0);
 if(type==='rack-u'){
  tube(tri,arch(0,0,.32,.012,.47,n),.033,s,steel);foot(-.32,0);foot(.32,0);return;
 }
 if(type==='rack-wave'){
  const radius=.265, arcN=near?9:4, pts=[[-1.325,.018,0]];
  // Continuous tube, alternating high and low turns; end feet only.
  for(let j=0;j<5;j++){
   const x=(j-2)*.53, top=j%2===0, y=top?.545:.255;
   for(let i=0;i<=arcN;i++){
    const a=Math.PI*(1-i/arcN);pts.push([x+radius*Math.cos(a),y+(top?1:-1)*radius*.63*Math.sin(a),0]);
   }
  }
  pts.push([1.325,.018,0]);tube(tri,pts,.032,near?6:4,steel);
  foot(-1.325,0);foot(1.325,0);return;
 }
 for(const z of [-.24,.24])box(tri,0,0,z,1.75,.035,.065,base);
 // Paired rails leave clear wheel slots; far keeps fewer tubes, retains the slot spacing.
 for(const x of [-.57,0,.57])for(const o of (near?[-.055,.055]:[-.042,.042])){
  const p=near?[[x+o,.034,-.24],[x+o,.23,-.13],[x+o,.335,.07],[x+o,.35,.16],[x+o,.034,.24]]:[[x+o,.034,-.24],[x+o,.344,.15],[x+o,.034,.24]];
  tube(tri,p,.016,near?6:4,steel);
 }
}
function annulus(tri,x,z,y0,y1,ro,ri,n,c){
 for(let i=0;i<n;i++){
  const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;
  const v=(r,h,t)=>[x+r*Math.cos(t),h,z+r*Math.sin(t)], m=[Math.cos((a+b)/2),0,Math.sin((a+b)/2)];
  const quad=(a,b,c,d,out)=>{tri(a,b,c,out,colr);tri(a,c,d,out,colr)};
  const colr=c;
  quad(v(ro,y1,a),v(ro,y1,b),v(ri,y1,b),v(ri,y1,a),[0,1,0]);
  quad(v(ri,y0,a),v(ri,y0,b),v(ro,y0,b),v(ro,y0,a),[0,-1,0]);
  quad(v(ro,y0,a),v(ro,y0,b),v(ro,y1,b),v(ro,y1,a),m);
  quad(v(ri,y0,a),v(ri,y0,b),v(ri,y1,b),v(ri,y1,a),mul(m,-1));
 }
}
function bin(tri,type,near){
 if(type==='bin-round'){
  const n=near?14:7;
  stack(tri,near?[[0,.175],[.03,.201],[.48,.207],[.51,.214]]:[[0,.18],[.50,.21]],shape(n),graphite,0,0,true);
  annulus(tri,0,0,.509,.55,.217,.162,n,cap);
  stack(tri,[[.511,.160],[.513,.160]],shape(n),shadow);
  if(near){
   annulus(tri,0,0,.635,.658,.205,.181,n,steel);
   for(let f=0;f<3;f++){const a=Math.PI*2*f/3,x=.184*Math.cos(a),z=.184*Math.sin(a);tube(tri,[[x,.54,z],[x,.636,z]],.011,5,steel);}
  }else{
   annulus(tri,0,0,.635,.658,.205,.181,n,steel);
   for(let f=0;f<3;f++){const a=Math.PI*2*f/3,x=.184*Math.cos(a),z=.184*Math.sin(a);box(tri,x,.544,z,.018,.096,.018,steel);}
  }return;
 }
 const duo=type==='bin-duo',count=duo?2:3,step=duo?.46:.39,w=count*step;
 box(tri,0,0,0,w+.02,.055,.42,graphite);
 if(duo){
  box(tri,0,.058,-.022,w,.91,.375,graphite,near?.012:0);
  for(let i=0;i<count;i++){
   const x=(i-(count-1)/2)*step,c=tones[i], ow=.275;
   box(tri,x,.071,.195,step-.025,.60,.055,c,near?.008:0);
   box(tri,x,.67,.199,step-.025,.032,.053,c);
   box(tri,x,.812,.199,step-.025,.14,.053,c);
   for(const d of [-1,1])box(tri,x+d*.169,.701,.199,.063,.113,.053,c);
   box(tri,x,.702,.167,ow,.111,.020,shadow);
   if(near)box(tri,x-.105,.613,.224,.12,.021,.017,steel);
  }
 }else{
  for(let i=0;i<count;i++){
   const x=(i-1)*step,c=tones[[4,2,3][i]];
   box(tri,x,.056,0,step-.012,.68,.38,c,near?.008:0);
   box(tri,x,.724,0,step-.01,.030,.39,cap);
   annulus(tri,x,0,.751,.778,.099,.071,near?10:6,c);
   stack(tri,[[.753,.07],[.754,.07]],shape(near?10:6),shadow,x,0);
   if(near)box(tri,x,.566,.198,step-.072,.041,.014,graphite);
  }
  for(const d of [-1,1])box(tri,d*.535,.058,-.166,.026,1.04,.035,graphite);
  box(tri,0,1.096,-.005,w+.12,.043,.49,cap,near?.01:0);
 }
}
const slant=Math.atan2(.28,.245);
export function placardFace(type){
 const a={
 'plaque-wall':{center:[0,.181,.044],normal:[0,0,1],width:1.05,height:.239},
 'plaque-post':{center:[0,.831,.150],normal:[0,0,1],width:.39,height:.72},
 'plaque-tilt':{center:add([0,.503,.068],mul([0,Math.cos(slant),Math.sin(slant)],.007)),normal:[0,Math.cos(slant),Math.sin(slant)],width:.65,height:.274}
 }[type];
 if(!a)throw new RangeError('unknown plaque');
 return a;
}
function plaque(tri,type,near){
 if(type==='plaque-wall'){
  box(tri,0,0,.000,1.17,.362,.070,stone,near?.009:0);
  box(tri,0,.031,.031,1.109,.300,.017,bronze,near?.006:0);
  box(tri,0,.054,.039,1.06,.255,.008,inset);
  if(near)for(const x of [-.541,.541])for(const y of [.052,.307])tube(tri,[[x,y,.040],[x,y,.048]],.007,6,edge);
 }else if(type==='plaque-post'){
  box(tri,0,0,0,.68,.078,.34,trip,near?.013:0);
  box(tri,0,.078,0,.54,1.239,.266,stone,near?.009:0);
  box(tri,0,.418,.131,.439,.827,.022,trip,near?.006:0);
  box(tri,0,.461,.144,.391,.740,.006,inset);
  if(near)box(tri,0,1.312,0,.557,.032,.282,stone,.009);
 }else{
  const pts=[[0,-.18],[0,.22],[.320,.22],[.60,-.025],[.60,-.18]];
  const rs=[-.39,.39].map(x=>pts.map(([y,z])=>[x,y,z]));
  rings(tri,[[-.39,.30,.02],[.39,.30,.02]],rs,stone);
  const [x,y,z]=[0,.503,.068];
  const normal=[0,Math.cos(slant),Math.sin(slant)],t=[0,Math.sin(slant),-Math.cos(slant)];
  const face=(w,h,d,c)=>{
   const cen=add([x,y,z],mul(normal,d)),v=(p,q)=>add(cen,add([p*w/2,0,0],mul(t,q*h/2)));
   tri(v(-1,-1),v(1,-1),v(1,1),normal,c);tri(v(-1,-1),v(1,1),v(-1,1),normal,c);
  };
  // Preserve display plane at both tiers and remove only cosmetic pieces.
  face(.685,.306,.002,trip);face(.65,.274,.004,inset);
  if(near)for(const xx of [-.3,.3])for(const q of [-.11,.11]){
   const p=add([xx,y,z],mul(t,q));tube(tri,[add(p,mul(normal,.005)),add(p,mul(normal,.008))],.008,6,edge);
  }
 }
}
export function makeCampusProps(placements,lod='near'){
 if(!['near','far'].includes(lod))throw new RangeError('unknown LOD');
 const positions=[],normals=[],colors=[],indices=[];
 for(const {type,x=0,y=0,z=0,scale=1,yaw=0} of placements){
  if(!propIds.includes(type)||![x,y,z,scale,yaw].every(Number.isFinite)||scale<=0)throw new RangeError('invalid placement');
  const co=Math.cos(yaw),si=Math.sin(yaw),turn=([a,b,c])=>[co*a+si*c,b,co*c-si*a];
  function tri(a,b,c,out,paint,ns){
   let n=unit(cross(sub(b,a),sub(c,a)));
   if(dot(n,out)<0){[b,c]=[c,b];n=mul(n,-1);if(ns)ns=[ns[0],ns[2],ns[1]];}
   for(const [i,p] of [a,b,c].entries()){
    indices.push(positions.length/3);positions.push(...add(mul(turn(p),scale),[x,y,z]));
    normals.push(...turn(ns?.[i]??n));colors.push(...paint);
   }
  }
  (type.startsWith('rack')?rack:type.startsWith('bin')?bin:plaque)(tri,type,lod==='near');
 }
 return {positions,normals,colors,indices,triangles:indices.length/3};
}

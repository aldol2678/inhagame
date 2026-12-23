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
export const propIds=Object.freeze(['manhole-round','utility-cover','event-banner','cone']);
export const EVENT_PROP_IDS=Object.freeze(['event-banner','cone']);
const iron=col([.31,.32,.29]),trim=col([.48,.47,.41]),black=col([.18,.20,.19]), ridge=col([.43,.41,.35]), pale=col([.89,.85,.68]);
const textile=col([.92,.92,.83]), lime=col([.58,.66,.25]), rope=col([.71,.74,.62]), tRim=col([.80,.83,.63]);
const orange=col([.87,.30,.12]), reflector=col([.94,.86,.69]), rubber=col([.27,.24,.20]), baseTop=col([.67,.36,.13]);
const oct=[[-.84,-1],[-1,-.84],[-1,.84],[-.84,1],[.84,1],[1,.84],[1,-.84],[.84,-1]];
function box(tri,x,y,z,w,h,d,paint,corners=square){
 const p=[[x,y,z],[x,y+h,z]];
 rings(tri,p,p.map(q=>corners.map(([u,v])=>[q[0]+u*w/2,q[1],q[2]+v*d/2])),paint);
}
function quad(tri,a,b,c,d,n,color){tri(a,b,c,n,color);tri(a,c,d,n,color)}
function stripe(tri,x,z,ang,wide,long,y,c){
 const p=(u,v)=>[x+u*Math.cos(ang)+v*Math.sin(ang),y,z-u*Math.sin(ang)+v*Math.cos(ang)];
 quad(tri,p(-wide/2,-long/2),p(-wide/2,long/2),p(wide/2,long/2),p(wide/2,-long/2),[0,1,0],c);
}
function diskRim(tri,r1,r2,y,n,color){
 const p=(r,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
 for(let i=0;i<n;i++){
  const a=r2pi*i/n,b=r2pi*(i+1)/n;
  quad(tri,p(r1,a),p(r1,b),p(r2,b),p(r2,a),[0,1,0],color);
 }
}
const r2pi=Math.PI*2;
function manhole(tri,near){
 const n=near?24:12;
 stack(tri,[[-.024,.304],[-.006,.318]],shape(n),black);
 stack(tri,[[-.006,.292],[-.003,.292]],shape(n),iron);
 diskRim(tri,.292,.318,0,n,trim);
 // Separate near concentric band and rosette relief. At distance keep the outer ring.
 if(near)diskRim(tri,.246,.256,-.001,n,ridge);
 const rows=near?8:4,cols=near?11:6;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const u=(i-(cols-1)/2)*(.46/cols)+(j%2?.009:0),v=(j-(rows-1)/2)*(.45/rows);
  if(Math.hypot(u,v)<.241)stripe(tri,u,v,(i+j)%2?Math.PI/4:-Math.PI/4,.017,near?.029:.042,-.0015,ridge);
 }
}
function utility(tri,near){
 const w=.51,d=.36,r=.021;
 box(tri,0,-.019,0,w,.013,d,black);
 box(tri,0,-.009,0,w-.037,.004,d-.037,iron);
 for(const s of [-1,1]){
  if(near){box(tri,0,-.006,s*(d-r)/2,w,.006,r,trim);box(tri,s*(w-r)/2,-.006,0,r,.006,d-2*r,trim);}
  else{stripe(tri,0,s*(d-r)/2,Math.PI/2,r,w,0,trim);stripe(tri,s*(w-r)/2,0,0,r,d-2*r,0,trim);}
 }
 const k=near?7:3;
 for(let i=0;i<k;i++)stripe(tri,(i-(k-1)/2)*(.39/k),0,0,.008,.22,-.003,ridge);
 if(near)for(const x of [-.22,.22])stripe(tri,x,0,0,.012,.044,-.002,pale);
}
export function bannerAttachment(){
 return {ownerId:'walkway_banner_bay',space:'local',topCenter:[0,.652,.018],attachX:[-.65,.65],placeholder:'행사 안내',front:[0,0,1]};
}
function banner(tri,near){
 // White cloth, green end panels, four lashing loops. No rail or collider duplicated.
 const n=near?16:6,w=1.40;
 const pt=(i,y)=>{const a=i/n,x=(a-.5)*w;return[x,y-.021*Math.sin(Math.PI*a),.037+.012*Math.sin(a*4*Math.PI+.8)*(.8-y)]};
 for(let i=0;i<n;i++){
  const a=pt(i,.223),b=pt(i+1,.223),c=pt(i+1,.647),d=pt(i,.647),clr=i/n<.18||(i+1)/n>.82?lime:textile;
  quad(tri,a,b,c,d,[0,0,1],clr);quad(tri,a,b,c,d,[0,0,-1],clr);
  if(near){
   for(const y of [.234,.633]){
    const p=(i,y)=>{const t=pt(i,y);t[2]+=.001;return t};
    quad(tri,p(i,y),p(i+1,y),p(i+1,y+.009),p(i,y+.009),[0,0,1],tRim);
   }
  }
 }
 for(const x of [-.65,.65])for(const y of [.255,.625]){
  const line=near?[[x,y,.04],[x,y+.025,.023],[x,y+.025,-.039],[x,y-.005,-.046]]:[[x,y,.04],[x,y+.022,-.04]];
  tube(tri,line,.006,near?5:4,rope);
 }
}
function cone(tri,near){
 const n=near?16:8;
 box(tri,0,0,0,.37,.025,.37,rubber,near?oct:square);
 if(near)box(tri,0,.024,0,.34,.019,.34,baseTop,oct);
 stack(tri,near?[[.042,.14],[.075,.125],[.32,.074],[.339,.069],[.43,.047],[.441,.045],[.583,.024],[.604,.015]]:[[.025,.142],[.339,.069],[.43,.047],[.597,.022]],shape(n),
  j=>j===(near?3:1)?reflector:orange,0,0,true);
}
export function makeCampusProps(placements,lod='near'){
 if(!['near','far'].includes(lod))throw new RangeError('unknown LOD');
 const positions=[],normals=[],colors=[],indices=[];
 for(const {type,x=0,y=0,z=0,scale=1,yaw=0,eventActive=false} of placements){
  if(!propIds.includes(type)||![x,y,z,scale,yaw].every(Number.isFinite)||scale<=0)throw new RangeError('invalid placement');
  if(EVENT_PROP_IDS.includes(type)&&eventActive!==true)continue;
  const co=Math.cos(yaw),si=Math.sin(yaw),turn=([a,b,c])=>[co*a+si*c,b,co*c-si*a];
  function tri(a,b,c,out,paint,ns){
   let n=unit(cross(sub(b,a),sub(c,a)));
   if(dot(n,out)<0){[b,c]=[c,b];n=mul(n,-1);if(ns)ns=[ns[0],ns[2],ns[1]];}
   for(const [i,p] of [a,b,c].entries()){
    indices.push(positions.length/3);positions.push(...add(mul(turn(p),scale),[x,y,z]));
    normals.push(...turn(ns?.[i]??n));colors.push(...paint);
   }
  }
  ({'manhole-round':manhole,'utility-cover':utility,'event-banner':banner,cone})[type](tri,lod==='near');
 }
 return {positions,normals,colors,indices,triangles:indices.length/3};
}

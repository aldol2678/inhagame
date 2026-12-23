import {STUDENT_FRONT_COLORS as C, PHOTO_STUDENT_COLORS as Legacy} from './student-center-palette.js';
import {STUDENT_CONNECTED} from './student-center-connected-data.js';
import {studentConnectedFrame} from './student-center-frame.js';
import {campusReliefHeight} from './campus-relief.js';
import {fillStudentCenterCandidate} from './student-center-candidate.js';
// Clip photo facades by the same bounded Core A clearance volume as their
// backing tower. This keeps visible panes from sealing the new physical void.
export function clipPhotoOpening(face){
 let inside=face;const outside=[];
 const split=(p,axis,value,sign)=>{const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],da=(a[axis]-value)*sign,db=(b[axis]-value)*sign;if(da>=0)out.push(a);if(da*db<0){const t=da/(da-db);out.push(a.map((v,k)=>v+(b[k]-v)*t));}}return out;};
 for(const [axis,value,sign]of [[0,-27.2,1],[0,-20.8,-1],[1,.08,1],[1,7,-1],[2,-19.2,1],[2,.1,-1]]){const p=split(inside,axis,value,-sign);if(p.length>=3)outside.push(p);inside=split(inside,axis,value,sign);if(inside.length<3)break;}
 return outside;
}
const palette={concrete:C.trim,warm:C.wall,wall:C.wall,oldWall:C.wall,culture:C.wall,dark:C.recess,terrace:'#b5a487',floor:'#c7b596',shop:'#b9aa84',service:C.wall,metal:'#596065',table:'#6d5845',yellow:'#f2cb5b',glass:C.glass,red:C.stairRed,plazaStair:C.plazaStone,roofService:C.roofService};
// Photo-facing skin only. Source prisms still define all walkable surfaces
// and collision. The curved stairs depict the upper exterior, not a new route.
const apronBeam={y0:3.48,y1:4.045,z0:12.97,z1:13.12};
const signCorners=[[-11,3.52,13.14],[-17.6,3.52,13.14],[-17.6,4.015,13.14],[-11,4.015,13.14]];
export function studentCenterPlazaSign({space='world'}={}){
 const point=space==='local'?p=>[...p]:studentConnectedFrame().toWorld;
 return {label:'비룡플라자',corners:signCorners.map(point)};
}

function facadePrism(tri,quad,ring,y0,y1,top,side=top,bottom=side){
 const lo=ring.map(([x,z])=>[x,y0,z]),hi=ring.map(([x,z])=>[x,y1,z]);
 for(let i=1;i<lo.length-1;i++){
  tri(bottom,lo[0],lo[i],lo[i+1]);tri(top,hi[0],hi[i+1],hi[i]);
 }
 for(let i=0;i<lo.length;i++){
  const j=(i+1)%lo.length;quad(side,lo[i],hi[i],hi[j],lo[j]);
 }
}
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
function fillFrontSkin(tri,quad){
 const box=(c,x0,y0,z0,x1,y1,z1,bottom=c)=>facadePrism(tri,quad,rect(x0,z0,x1,z1),y0,y1,c,c,bottom);
 const face=(c,x0,y0,x1,y1,z)=>quad(c,[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]);
 for(const [x0,x1] of [[-31,-6.04],[6.04,31]]){
  const {y0,y1,z0,z1}=apronBeam;
  box(C.fascia,x0,y0,z0,x1,y1,z1,C.soffit);
  box(C.trim,x0,4.035,z0,x1,4.075,z1+.035);
 }
 // Split the existing low walls into framed bays. The original entrance gaps
 // and wall collider lines remain intact; glass is not a new passage.
 for(const [x0,x1,count] of [[-28,-18,4],[-9,9,9],[14,28,7]]){
  const z=11.39, step=(x1-x0)/count;
  for(let i=0;i<count;i++){
   const a=x0+i*step,b=a+step;
   face(C.foyerGlass,a+.05,.27,b-.05,3.42,z);
   face(C.trim,a,0,a+.13,3.51,z+.012);
   face(C.soffit,a+.13,.28,b-.05,.37,z+.009);
   face(C.wall,a+.13,2.19,b-.05,2.28,z+.009);
  }
  face(C.trim,x1-.13,0,x1,3.51,z+.012);
  face(C.soffit,x0,3.41,x1,3.51,z+.012);
 }
 // Faceted cream balcony fronts. Return each facet into the original
 // slab: upper silhouettes change without moving the approved interiors.
 for(const [x0,x1,y,z] of [[-25,21,10.57,-2.75],[-17.5,21.5,14.37,-6.75],[-10.5,20.5,17.98,-10.14]]){
  const points=[[x0,z+.41],[x0*.66,z+2.34],[x1*.21,z+3.20],[x1*.72,z+2.98],[x1,z+.44]];
  for(let i=1;i<points.length;i++){
   const [xA,zA]=points[i-1],[xB,zB]=points[i];
   const ring=[[xA,z-1.35],[xB,z-1.35],[xB,zB],[xA,zA]];
   facadePrism(tri,quad,ring,y-.40,y,C.fascia,C.fascia,C.soffit);
   facadePrism(tri,quad,[[xA,zA-.14],[xB,zB-.14],[xB,zB+.04],[xA,zA+.04]],y-.025,y+.18,C.landing);
  }
 }
 // Rounded half-ellipse landings project from the tall red stair core.
 const levels=[4.45,8.40,12.35];
 for(const [index,y] of levels.entries()){
  const centerX=index===0?29.05:27.6, centerZ=-2.38;
  const ring=Array.from({length:17},(_,i)=>{
   const a=i*Math.PI/16;return [centerX+4.10*Math.cos(a),centerZ+6.72*Math.sin(a)];
  });
  facadePrism(tri,quad,ring,y-.59,y,C.landing,C.landing,C.soffit);
  // Keep the first landing ahead of the core but behind the walkable terrace.
  facadePrism(tri,quad,ring.map(([x,z])=>[centerX+(x-centerX)*.97,centerZ+(z-centerZ)*.97]),y-.75,y-.58,C.soffit);
 }
 // Alternating diagonal cheeks are visible in the gaps between the landings.
 for(const [i,y] of levels.entries()){
  const x0=i%2?23.55:31.60,x1=i%2?31.62:23.56,base=y-1.05,top=y+1.10;
  const z0=-4.3,z1=-2.1,thick=.56;
  const a=[x0,base,z0], b=[x1,top,z0], c=[x1,top,z1], d=[x0,base,z1];
  const lifted=p=>[p[0],p[1]+thick,p[2]],A=lifted(a),B=lifted(b),D=lifted(d),E=lifted(c);
  // Quad orientation follows whichever direction the flight ascends.
  const q=(...pts)=>quad(C.stairRed,...(x0>x1?pts.reverse():pts));
  q(a,d,c,b);q(A,B,E,D);q(d,D,E,c);q(a,b,B,A);q(a,A,D,d);q(b,c,E,B);
  const front=z1+.012;
  const band=[[x0,base+.42,front],[x1,top+.42,front],[x1,top+.72,front],[x0,base+.72,front]];
  quad(C.landing,...(x0>x1?band.reverse():band));
 }
 // Red vertical face and the triangular crown seen in the present-day photo.
 face(C.stairRed,25.1,3.35,29.8,14.6,-2.48);
 box(C.stairRed,26.70,3.51,-3.72,28.40,14.48,-2.44);
 tri(C.stairRed,[25.1,14.59,-2.48],[29.8,14.59,-2.48],[28.85,17.1,-2.48]);
}

// Match the shared solids: white flat roof rim, continuous teal bands on
// the three breaks of the front wall, and the dark set-back lower level.
function fillPondLeftWingSkin(tri,quad){
 const edges=[
  [[65.7,33.2],[48.4,32.6]],[[48.4,32.6],[37.6,19.5]],
  [[37.6,19.5],[28.1,-6.6]],[[65.7,-1.9],[65.7,33.2]]
 ];
 for(const [a,b] of edges){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const p=(t,y,offset=.032)=>[a[0]+dx*t+dz/length*offset,y,a[1]+dz*t-dx/length*offset];
  const band=(color,lo,hi,t0=0,t1=1,offset=.032)=>quad(color,p(t1,lo,offset),p(t0,lo,offset),p(t0,hi,offset),p(t1,hi,offset));
  band(C.landing,13.88,14.31,0,1,.06);
  band(C.glass,10.16,12.45,.025,.975);
  band(C.trim,10.01,10.18,.022,.978,.054);
  band(C.trim,12.44,12.59,.022,.978,.054);
  const count=Math.ceil(length/1.55);
  for(let i=1;i<count;i++)band(C.trim,10.16,12.46,i/count-.036/length,i/count+.036/length,.057);
 }
 for(const [a,b] of [[[64.0,25.4],[48.4,23.6]],[[48.4,23.6],[38,11.5]]]){
  const [dx,dz]=[b[0]-a[0],b[1]-a[1]],length=Math.hypot(dx,dz),p=(t,y,o)=>[a[0]+dx*t+dz/length*o,y,a[1]+dz*t-dx/length*o];
  quad(C.foyerGlass,p(.965,.65,.04),p(.035,.65,.04),p(.035,3.64,.04),p(.965,3.64,.04));
  for(let i=1;i<7;i++){
   const u=i/7,d=.07/length;
   quad(C.soffit,p(u+d,.60,.057),p(u-d,.60,.057),p(u-d,3.68,.057),p(u+d,3.68,.057));
  }
 }
}
function fillPlazaFinishes(tri,quad){
 const f=studentConnectedFrame();
 const paint=([x,z],lift=.028)=>{const [wx,,wz]=f.toWorld([x,0,z]);return [x,2*campusReliefHeight(wx,wz)+lift,z];};
 // Narrow, broken-width stone apron tucked beneath the wing; no curb or
 // support surface is added. Thin joints and varied slabs follow the fold.
 const spans=[
  [[37.3,14.8],[43.5,21.2],[44.65,24.5],[39.6,20.25]],
  [[43.5,21.2],[49,27.65],[50.6,31.8],[44.65,24.5]],
  [[49,27.65],[57.2,29.1],[57.2,34.1],[50.6,31.8]],
  [[57.2,29.1],[64.0,29.65],[65.1,34.5],[57.2,34.1]]
 ];
 for(const s of spans){
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  for(let i=0;i<4;i++){
   const t=i/4,u=(i+.975)/4;
   const pts=[mix(s[0],s[1],t),mix(s[0],s[1],u),mix(s[3],s[2],u),mix(s[3],s[2],t)].map(p=>paint(p));
   const area=(pts[1][0]-pts[0][0])*(pts[2][2]-pts[0][2])-(pts[1][2]-pts[0][2])*(pts[2][0]-pts[0][0]);
   quad(C.plazaPaving,...(area>0?pts.reverse():pts));
  }
 }
 // Extend the folded paving out into the recess and around the fan.
 // This thin finish follows existing terrain and never adds a collider.
 for(let row=0;row<8;row++){
  const z=13.15+row*2.55,z1=z+2.51,side=-35-Math.max(0,row-4)*.7;
  for(let col=0;col<10;col++){
   const x=side+col*2.76,x1=x+2.71;
   const c=(row*3+col)%7===0?C.plazaStoneAlt:C.plazaStone;
   quad(c,...[[x,z],[x,z1],[x1,z1],[x1,z]].map(p=>paint(p,.037)));
  }
 }
 // Continuous pale nosings follow the shared tread polygon, not its bbox.
 for(const p of STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('PlazaCurveTread'))){
  const [a,b,c,d]=p.polygon,y=p.maxY+.008;
  const top=q=>[q.x,y,q.z],inset=(outer,inner)=>({x:outer.x+.18*(inner.x-outer.x),z:outer.z+.18*(inner.z-outer.z)});
  quad(C.landing,top(inset(d,a)),top(d),top(c),top(inset(c,b)));
 }
 // Cap the two service blocks, set back from both roof edges.
 for(const p of STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('RoofService'))){
  const ring=p.polygon.map(({x,z})=>[x,z]);
  facadePrism(tri,quad,ring,p.maxY-.06,p.maxY+.045,C.landing);
 }
}
function fillTowerGlazing(quad){
 // A single narrow vertical bay follows the visible outer curve.
 // Full-width dark belts from the historic concept are not present.
 const point=(a,y,r=4.66)=>[-30+Math.sin(a)*r,y,-10+Math.cos(a)*r];
 for(let row=0;row<12;row++){
  const low=1.05+row*1.12,hi=low+.97;
  for(let i=0;i<4;i++){
   const a=-.35+i*.175,b=a+.164;
   quad(C.towerGlass,point(a,low),point(b,low),point(b,hi),point(a,hi));
  }
 }
}
const detail=/Window|mullion|Rail_|ShadowLine|Wayfinding|QA|CoreGuide|Table|Bench|Counter|Shelf|Seat/;
export function fillStudentCenterConnected(batch,tier='BASE',{space='world',view='connected'}={}){
 if(!['world','local'].includes(space)||!['connected','cutaway'].includes(view))throw Error('Unsupported connected preview options');
 if(!['BASE','NEAR','DETAIL'].includes(tier)||tier==='DETAIL')return batch;
 const f=studentConnectedFrame(),point=p=>space==='local'?p:f.toWorld(p),tri=(c,...v)=>batch.triangle(c,...v.map(point)),quad=(c,...v)=>batch.quad(c,...v.map(point));
 for(const p of STUDENT_CONNECTED.prisms){
  if((tier==='NEAR')!==detail.test(p.sourceName))continue;
  if(view==='cutaway'&&p.section==='exterior'&&p.minY>7)continue;
  const wingTop=p.sourceName.startsWith('PondLeftWingUpper');
  const c=/^StairCheek/.test(p.sourceName)?C.soffit:palette[p.material]||C.wall,lower=p.polygon.map(q=>[q.x,p.minY,q.z]),upper=p.polygon.map(q=>[q.x,p.maxY,q.z]);
  for(let i=1;i<lower.length-1;i++){tri(c,lower[0],lower[i],lower[i+1]);tri(wingTop?C.landing:c,upper[0],upper[i+1],upper[i]);}
  for(let i=0;i<lower.length;i++){const j=(i+1)%lower.length;quad(c,lower[i],upper[i],upper[j],lower[j]);}
 }
 if(tier==='BASE'&&view==='connected'){fillFrontSkin(tri,quad);fillPondLeftWingSkin(tri,quad);fillPlazaFinishes(tri,quad);fillTowerGlazing(quad);}
 if(tier==='NEAR'){
  // Retain the phase-one photo-only quads; source geometry itself is emitted
  // above from the cut prisms, so uncut glass/mass is never reintroduced.
  fillStudentCenterCandidate({box(){},tube(){},quad:(c,...v)=>{if(v.every(([x,,z])=>Math.abs(Math.hypot(x+30,z+10)-4.64)<.002))return;for(const face of clipPhotoOpening(v))for(let i=1;i<face.length-1;i++)tri(c===Legacy.glass?C.glass:c===Legacy.trim?C.trim:c,face[0],face[i],face[i+1]);}},'NEAR',{space:'local'});
 }
 return batch;
}

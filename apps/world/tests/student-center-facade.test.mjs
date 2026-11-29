import test from 'node:test';
import assert from 'node:assert/strict';
import * as facade from '../src/student-center-connected-geometry.js';
import {STUDENT_CONNECTED, STUDENT_WORLD_COLLIDERS} from '../src/student-center-connected-data.js';
import {STUDENT_FRONT_COLORS as C} from '../src/student-center-palette.js';

const capture=options=>{
 const faces=[];
 facade.fillStudentCenterConnected({triangle:(color,...points)=>faces.push({color,points}),
  quad:(color,...points)=>faces.push({color,points})},'BASE',options);
 return faces;
};

test('the pond-facing stairs have three projecting rounded landing bands and a red spine',()=>{
 const faces=capture({space:'local'});
 const cheek=faces.filter(f=>f.color===C.stairRed&&f.points.every(([x,y,z])=>x>=20&&y>=3.2&&z>=-6.5));
 assert.ok(cheek.length>=10,'visible red stair flights must project in front of the core');
 const arcs=faces.filter(f=>f.color===C.landing&&f.points.every(([x,,z])=>x>=23&&z>=-6.5)).flatMap(f=>f.points);
 for(const height of [4.45,8.40,12.35]){
  const at=arcs.filter(p=>Math.abs(p[1]-height)<1e-7);
  assert.ok(new Set(at.map(p=>p[0])).size>=8,'curved landing top at '+height);
  assert.ok(Math.max(...at.map(p=>p[2]))>-2,'landing should visibly project out from its base');
 }
});

test('the lower entrance wall becomes framed, recessed-looking bays and keeps the walkthrough data',()=>{
 const faces=capture({space:'local'});
 const groundPanes=faces.filter(f=>f.color===C.foyerGlass&&f.points.every(([,y,z])=>y>=.22&&y<=3.52&&z>10.6));
 assert.ok(groundPanes.length>=18,'visible separate ground-floor bays');
 assert.ok(STUDENT_CONNECTED.openings.door1);
 assert.equal(STUDENT_CONNECTED.prisms.filter(p=>/^ExtStep\d+$/.test(p.sourceName)).length,16);
 assert.ok(STUDENT_WORLD_COLLIDERS.some(p=>p.sourceName==='PilotisShadowL'));
});

test('the plaza lettering is attached to a fixed vertical fascia clear of the entry stair',()=>{
 assert.equal(typeof facade.studentCenterPlazaSign,'function');
 const {label,corners}=facade.studentCenterPlazaSign({space:'local'});
 assert.equal(label,'비룡플라자');
 assert.ok(corners.every(([x,y,z])=>x<-8&&y>=3.4&&y<=4.05&&z>13));
 assert.ok(corners[0][0]>corners[1][0],'left-to-right faces the pond after reflection');
});

test('the pond-side left wing is attached to 7호관, with a folded footprint and no screen-only solid',()=>{
 const wing=STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('PondLeftWing'));
 assert.ok(wing.length>=6,'missing connected wing');
 const upper=wing.filter(p=>p.sourceName.startsWith('PondLeftWingUpper'));
 assert.equal(upper.length,3);
 const points=upper.flatMap(p=>p.polygon);
 assert.ok(Math.min(...points.map(p=>p.x))<30.3,'connection overlaps the 7호관 terrace edge');
 assert.ok(Math.max(...points.map(p=>p.x))>=64,'main hall extends through the missing left roof wing');
 assert.ok(Math.max(...points.map(p=>p.z))>=31,'far wing projects toward the pond');
 assert.ok(upper.every(p=>p.maxY<16&&!p.support),'exterior roof does not add a climbable floor');
 assert.equal(STUDENT_WORLD_COLLIDERS.filter(p=>p.sourceName.startsWith('PondLeftWing')).length,wing.length);
});

test('new wing does not leave the mapped student-center outline or add an invisible floor',async()=>{
 const [{FACILITIES},{studentConnectedFrame},{polygonOverlap}]=await Promise.all([
  import('../src/campus-facilities.js'),import('../src/student-center-frame.js'),import('../src/polygon-collision.js')]);
 const footprint=FACILITIES.find(p=>p.id==='bldg_07').rings[0];
 const frame=studentConnectedFrame(), wing=STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('PondLeftWing'));
 for(const p of wing)for(const v of p.polygon){
  const [x,,z]=frame.toWorld([v.x,0,v.z]);
  assert.ok(polygonOverlap(x,z,footprint,0),`${p.sourceName}: ${v.x}, ${v.z}`);
 }
 assert.ok(!STUDENT_CONNECTED.supports.some(p=>p.id.startsWith('PondLeftWing')));
});

test('wing glazing and roof trim face outward instead of disappearing from the pond',()=>{
 const skins=[];
 facade.fillStudentCenterConnected({triangle(){},quad:(color,...points)=>skins.push({color,points})},'BASE',{space:'local'});
 const bands=skins.filter(q=>q.color===C.glass&&q.points.every(([x,y,z])=>x>=28.2&&y>=10&&z>=-7));
 assert.ok(bands.length>=3);
 for(const {points:[a,b,c]} of bands){
  const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
  const nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  assert.ok(nx>0||nz>0,'outer wall faces away from the enclosed roof');
 }
});

test('curved plaza stair shares collision and support, and walks both ways to the existing terrace',async()=>{
 const {createStudentConnectedWalk}=await import('../src/student-center-connected.js');
 const steps=STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('PlazaCurveTread'));
 assert.equal(steps.length,15);
 assert.equal(STUDENT_WORLD_COLLIDERS.filter(p=>p.sourceName.startsWith('PlazaCurveTread')).length,15);
 const walk=createStudentConnectedWalk();
 const path=[[-26,10],[-25,13],[-24.8,15],[-24,18],[-23,22],[-22.6,27.2]];
 for(const route of [path,[...path].reverse()]){
  let pos={x:route[0][0],z:route[0][1],elevation:route===path?4.045:0};
  for(const [x,z] of route.slice(1)){pos=walk.step(pos,x,z);assert.equal(pos.blocked,false,JSON.stringify(pos));}
  assert.ok(Math.abs(pos.elevation-(route===path?0:4.045))<1e-7);
 }
});

test('wing forecourt paving has a visual finish without adding a phantom floor or obstacle',()=>{
 const pave=capture({space:'local'}).filter(p=>p.color===C.plazaPaving);
 assert.ok(pave.length>=6);
 assert.ok(pave.every(p=>p.points.every(([x,y,z])=>x>35&&y<.10&&z>=13)));
 assert.ok(!STUDENT_WORLD_COLLIDERS.some(p=>p.sourceName.startsWith('WingPaving')));
});

test('roof service blocks are anchored on real roofs, not new walkable floors',()=>{
 const units=STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('RoofService'));
 assert.equal(units.length,2);
 assert.deepEqual(units.map(p=>p.minY),[14.30,22.55]);
 assert.ok(units.every(p=>!p.support&&p.maxY>p.minY));
});

test('default campus controller reaches the curved stair landing without snaps or stalls',async()=>{
 const {studentConnectedFrame}=await import('../src/student-center-frame.js');
 const {PlayerController}=await import('../src/player-controller.js');
 const {WALK_SHAPE}=await import('../src/player-dimensions.js');
 const frame=studentConnectedFrame(), feet=4.045/2;
 const route=[[-22.6,27.2],[-23,22],[-24,18],[-24.8,15],[-25,13],[-26,10]];
 globalThis.window={addEventListener(){}};
 globalThis.document={body:{dataset:{}},getElementById:()=>null};
 globalThis.HTMLElement=class{};
 for(const points of [route,[...route].reverse()]){
  const [x,,z]=frame.toWorld([points[0][0],0,points[0][1]]);
  const start=points===route?0:feet, pos={x,y:start+WALK_SHAPE.footOffset,z};
  const controller=new PlayerController({getLocalPosition:()=>({...pos}),
   setLocalPosition:(x,y,z)=>Object.assign(pos,{x,y,z}),setLocalEulerAngles(){}});
  let biggestStep=0;
  for(const [tx,tz] of points.slice(1)){
   const [endX,,endZ]=frame.toWorld([tx,0,tz]),dx=endX-pos.x,dz=endZ-pos.z;
   const distance=Math.hypot(dx,dz),n=Math.ceil(distance/.05);
   controller.setAssistedMovement({x:dx,z:dz});
   for(let i=0;i<n;i++){
    const y=pos.y;controller.update(distance/n/controller.walkSpeed);
    biggestStep=Math.max(biggestStep,Math.abs(pos.y-y));
   }
   assert.ok(Math.hypot(pos.x-endX,pos.z-endZ)<1e-5,JSON.stringify(pos));
  }
  assert.ok(biggestStep<.151);
  assert.ok(Math.abs(pos.y-WALK_SHAPE.footOffset-(points===route?feet:0))<1e-7);
 }
});

test('pond promenade lamps clear the curved staircase rather than standing in its treads',async()=>{
 const {CAMPUS_NIGHT_LAMPS}=await import('../src/environment/night-campus-lamp-layout.js');
 const {polygonOverlap}=await import('../src/polygon-collision.js');
 const stairs=STUDENT_WORLD_COLLIDERS.filter(p=>p.sourceName.startsWith('PlazaCurve'));
 const lamps=CAMPUS_NIGHT_LAMPS.filter(p=>p.sourceKind==='inkyung-promenade');
 assert.ok(lamps.length>=3);
 for(const l of lamps)assert.ok(!stairs.some(p=>polygonOverlap(l.center.x,l.center.z,p.polygon,.28)),l.id);
});

test('the right stair spreads into the plaza with shared angled treads and bounded footing',()=>{
 const steps=STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('PlazaCurveTread'));
 const width=(p,a,b)=>Math.abs(p.polygon[a].x-p.polygon[b].x);
 assert.ok(width(steps.at(-1),2,3)>1.65*width(steps[0],0,1),'broad approach and narrower terrace head');
 assert.ok(Math.abs(steps.at(-1).polygon[3].x-steps[0].polygon[0].x)>6,'one side sweeps across the plaza');
 for(let i=0;i<steps.length-1;i++){
  assert.deepEqual(steps[i].polygon[2],steps[i+1].polygon[1]);
  assert.deepEqual(steps[i].polygon[3],steps[i+1].polygon[0]);
 }
 for(const p of steps){
  const s=STUDENT_CONNECTED.supports.find(s=>s.id===p.sourceName);
  assert.ok(s.x0>=Math.max(p.polygon[0].x,p.polygon[3].x));
  assert.ok(s.x1<=Math.min(p.polygon[1].x,p.polygon[2].x));
 }
});

test('the forecourt has distinct stone panels and the upper terraces have swept fascia',()=>{
 const faces=capture({space:'local'});
 const plaza=faces.filter(f=>f.color===C.plazaStone&&f.points.every(([x,,z])=>x<-7&&z>=13));
 assert.ok(plaza.length>=12,'a paved forecourt, not a grass strip at the foot of the stairs');
 const ledges=faces.filter(f=>f.color===C.landing&&f.points.every(([x,y,z])=>x<20&&y>10&&y<19&&z>-11)&&new Set(f.points.map(p=>p[2])).size>1);
 assert.ok(ledges.length>=12,'three broken horizontal terrace edges');
});

test('the wing undercroft is open beyond its set-back lower wall and the red stair projects from the facade',()=>{
 const wing=STUDENT_CONNECTED.prisms.filter(p=>p.sourceName.startsWith('PondLeftWingLower'));
 assert.ok(wing.every(p=>Math.max(...p.polygon.map(q=>q.z))<=26));
 const faces=capture({space:'local'});
 for(const y of [4.45,8.4,12.35])
  assert.ok(faces.some(f=>f.color===C.landing&&f.points.some(([x,h,z])=>x>25&&Math.abs(h-y)<1e-7&&z>3.8)),'visible landing at '+y);
});

test('the rounded tower glazing is a narrow vertical stack with no dark belt',()=>{
 const tower=capture({space:'local'}).filter(f=>f.color===C.towerGlass);
 assert.ok(tower.length>=8);
 const pts=tower.flatMap(f=>f.points),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
 assert.ok(Math.max(...ys)-Math.min(...ys)>10);
 assert.ok(Math.max(...xs)-Math.min(...xs)<3.5);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { fillBackBenchModel,fillGateBollard,fillHawaiiPlanterModel,fillWayfindingModel } from '../src/campus-props/placed-props.js';
import { iiacWayfindingRecords } from '../src/back-approach-geometry.js';
import { BACK_BENCH_SEAT } from '../src/back-furniture-layout.js';
const record=run=>{const faces=[];run({triangle:(color,...points)=>faces.push({color,points})});return faces;};
const range=(faces,i)=>{const vals=faces.flatMap(q=>q.points.map(p=>p[i]));return [Math.min(...vals),Math.max(...vals)];};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('bollard meshes fit native anchors and budget',()=>{
 for(const [kind,w,h,n] of [['round',.116,.43,44],['square',.12,.52,28]]){
  const faces=record(b=>fillGateBollard(b,{x:5,y:0,z:8},kind,'#505b5b','#d8b453'));
  assert.equal(faces.length,n);near(range(faces,0)[0],5-w/2);near(range(faces,0)[1],5+w/2);
  assert.deepEqual(range(faces,1),[0,h]);assert.equal(new Set(faces.map(q=>q.color)).size,2);
 }
});
test('bench sits within native collision bounds and supports both existing seat anchors',()=>{
 const faces=record(b=>fillBackBenchModel(b,{x:0,y:.1,z:0},BACK_BENCH_SEAT,'wood','metal'));
 assert.equal(faces.length,240);
 for(const [a,b,extent] of [[...range(faces,0),.55],[...range(faces,2),.23]])assert.ok(a>=-extent-1e-9&&b<=extent+1e-9);
 near(range(faces,1)[0],.1);near(range(faces,1)[1],.62);
 const top=.33+.055/2;
 const seat=faces.filter(q=>q.color==='wood'&&q.points.every(p=>Math.abs(p[1]-top)<1e-9));
 assert.ok(seat.length>=4);
 for(const u of [-.25,.25])assert.ok(seat.some(q=>range([q],0)[0]<=u&&range([q],0)[1]>=u&&range([q],2)[0]<=0&&range([q],2)[1]>=0));
});
test('IIAC sign retains text record and sign face depth',()=>{
 assert.equal(iiacWayfindingRecords()[0].label,'↑ 후문    하이테크센터 →');
 const faces=record(b=>fillWayfindingModel(b,{x:0,y:0,z:0},1.55));assert.equal(faces.length,32);near(range(faces,2)[0],-.185);
 near(range(faces.filter(q=>q.color==='#58616a'),1)[1],1.55);assert.ok(faces.some(q=>q.color==='#254854'));
});
test('park planter uses original rim radius and native palette without a display base',()=>{
 const faces=record(b=>fillHawaiiPlanterModel(b,{x:0,y:0,z:0}));assert.equal(faces.length,240);
 assert.ok(faces.every(q=>q.points.every(p=>Math.hypot(p[0],p[2])<=1.6+1e-9&&p[1]>=0)));
 assert.ok(faces.some(q=>q.color==='#798858'));assert.ok(new Set(faces.map(q=>q.color)).size<=5);
});

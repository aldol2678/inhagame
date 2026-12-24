import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const [beforePath,afterPath,output]=process.argv.slice(2);
assert.ok(beforePath&&afterPath&&output,'usage: before/report.json after/report.json comparison.json');
const before=JSON.parse(await readFile(beforePath,'utf8')),after=JSON.parse(await readFile(afterPath,'utf8'));
assert.ok(!before.error&&!after.error);assert.equal(before.renderer,after.renderer);
assert.equal(before.measurement,after.measurement,'baseline and candidate must use identical completion protocol');
assert.ok(before.measurement.includes('synchronous 1px framebuffer readback'),'GPU completion must be measured');
assert.deepEqual(before.cameras,after.cameras);
const expectedViews=['desktop','portrait','landscape'].flatMap(viewport=>
 ['CAM-A','CAM-B','CAM-C','CAM-D','CAM-E','CAM-F','CAM-G','FIVE-SOUTH-ENTRY'].map(id=>`${viewport}/${id}`)).sort();
for(const report of [before,after])assert.deepEqual(report.views.map(v=>`${v.viewport}/${v.id}`).sort(),expectedViews,'all 24 views must be measured exactly once');
// Mission-specific surrogate budgets declared before measurement. They are
// not a project-wide/mobile-device performance guarantee.
const budgets={p95Ratio:1.15,p95SlackMs:2,drawCallDelta:16,triangleRatio:1.05,vramRatio:1.10,heapRatio:1.15};
const views=after.views.map(a=>{
 const b=before.views.find(b=>b.viewport===a.viewport&&b.id===a.id);assert.ok(b);
 assert.deepEqual(a.framebuffer,b.framebuffer);assert.deepEqual(a.camera,b.camera);assert.equal(a.samples,b.samples);
 for(const report of [a,b]){
  assert.ok(report.samples>=60);
  for(const key of ['rawIntervals','rawCompletedFrameMs'])assert.ok(report[key]?.length===report.samples&&report[key].every(t=>Number.isFinite(t)&&t>0),'retain every measured frame');
 }
 for(const key of ['p50Ms','p95Ms','completedFrameP95Ms','fps','drawCalls','triangles','vramBytes','heapBytes'])assert.ok(Number.isFinite(a[key])&&a[key]>0&&Number.isFinite(b[key])&&b[key]>0,`${a.viewport}/${a.id}: ${key}`);
 const delta=Object.fromEntries(['p50Ms','p95Ms','fps','drawCalls','triangles','vramBytes','heapBytes'].map(k=>[k,a[k]-b[k]]));
 const holds=[];
 if(a.p95Ms>b.p95Ms*budgets.p95Ratio+budgets.p95SlackMs)holds.push('p95');
 if(a.completedFrameP95Ms>b.completedFrameP95Ms*budgets.p95Ratio+budgets.p95SlackMs)holds.push('completedFrameP95');
 if(delta.drawCalls>budgets.drawCallDelta)holds.push('drawCalls');
 if(a.triangles>b.triangles*budgets.triangleRatio)holds.push('triangles');
 if(a.vramBytes>b.vramBytes*budgets.vramRatio)holds.push('vram');
 if(a.heapBytes>b.heapBytes*budgets.heapRatio)holds.push('heap');
 return {viewport:a.viewport,id:a.id,before:b,after:a,delta,holds};
});
// Accumulated scene cost since the original October baseline. Draw calls and triangles
// barely depend on the machine, so the recorded counts stay comparable. Reported, never a gate.
const october=JSON.parse(await readFile(new URL('../fixtures/north-walkway-october.json',import.meta.url),'utf8'));
const sinceOctober=views.map(v=>{
 const [drawCalls,triangles]=october.views[`${v.viewport}/${v.id}`];
 return {viewport:v.viewport,id:v.id,drawCalls:[drawCalls,v.after.drawCalls],triangles:[triangles,v.after.triangles]};
});
const report={baselineHead:before.head,candidateHead:after.head,measurement:after.measurement,budgets,
 status:views.some(v=>v.holds.length)?'HOLD':'PASS_SURROGATE_ONLY',physicalMobile:'NOT_MEASURED',views,
 octoberBaseline:october.head,sinceOctober};
await writeFile(output,JSON.stringify(report,null,2)+'\n');
console.log(report.status);
for(const v of views){
 const limit=v.before.completedFrameP95Ms*budgets.p95Ratio+budgets.p95SlackMs;
 console.log(`${v.viewport} ${v.id}: rAF P95 ${v.before.p95Ms.toFixed(1)} -> ${v.after.p95Ms.toFixed(1)}; completed-frame P95 ${v.before.completedFrameP95Ms.toFixed(3)} -> ${v.after.completedFrameP95Ms.toFixed(3)}; limit ${limit.toFixed(3)}; margin ${(limit-v.after.completedFrameP95Ms).toFixed(3)}; draws ${v.delta.drawCalls>=0?'+':''}${v.delta.drawCalls}; ${v.holds.join(',')||'within budget'}`);
 if(v.holds.length)console.log('failed-frame-distribution',JSON.stringify({viewport:v.viewport,id:v.id,before:v.before.rawCompletedFrameMs,after:v.after.rawCompletedFrameMs}));
}
console.log(`Accumulated since ${october.head.slice(0,8)} (report only)`);
for(const v of sinceOctober)console.log(`${v.viewport} ${v.id}: draws ${v.drawCalls.join(' -> ')}; triangles ${v.triangles.map(Math.round).join(' -> ')}`);
if(report.status==='HOLD')process.exitCode=1;

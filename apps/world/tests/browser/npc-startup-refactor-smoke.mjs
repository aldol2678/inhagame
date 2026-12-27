// Actual local preview NPC boot + signed-out quest readback, with offline harness.
// No synthetic login or account/server reward mutation.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {startSmoke,TIMEOUT_MS} from './harness.mjs';
const output=process.env.REFACTOR_NPC_OUTPUT||'test-results/npc-startup-refactor';
await mkdir(output,{recursive:true});
const smoke=await startSmoke({viewport:{width:1280,height:720},contextOptions:{deviceScaleFactor:1}});
const report={status:'RUNNING',steps:[]};
try{
 const page=await smoke.context.newPage(),fatal=smoke.watch(page);
 await page.goto(smoke.origin+'/campus/?npcTest=a-r1&envTime=day&envWeather=clear',{waitUntil:'domcontentloaded',timeout:TIMEOUT_MS});
 await Promise.race([page.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus()?.loading?.finished,null,{timeout:TIMEOUT_MS}),fatal]);
 report.steps.push('campus-boot');
 await Promise.race([page.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus()?.npcTest?.status==='READY',null,{timeout:TIMEOUT_MS}),fatal]);
 const snap=await page.evaluate(()=>{
   const s=window.__INHAGAME_P0__.getStatus(),n=s.npcTest;
   return {renderer:s.renderer,loading:s.loading.finished,npcStatus:n.status,npcCount:n.npc_count,
     main1:{enabled:n.quest.enabled,signedIn:n.quest.signedIn,statusState:n.quest.statusState},
     main2:{enabled:n.main2Quest.enabled,signedIn:n.main2Quest.signedIn,statusState:n.main2Quest.statusState}};
 });
 assert.equal(snap.renderer,'WebGL2');assert.equal(snap.loading,true);assert.ok(snap.npcCount>0);
 assert.deepEqual(snap.main1,{enabled:true,signedIn:false,statusState:'SIGNED_OUT'});
 assert.deepEqual(snap.main2,{enabled:true,signedIn:false,statusState:'SIGNED_OUT'});
 report.snapshot=snap;report.steps.push('npc-ready','quest-signed-out');
 assert.deepEqual(smoke.problems,[]);report.status='PASS';
 await page.screenshot({path:output+'/desktop.png',timeout:TIMEOUT_MS});
} catch(error){report.status='FAIL';report.error=String(error?.stack||error);console.error(report.error);}
finally{report.errors=[...smoke.problems];await smoke.close();await writeFile(output+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));if(report.status!=='PASS')process.exitCode=1;

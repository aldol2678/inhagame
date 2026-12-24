// Real offline /campus/ scene and NPC runtime; no synthetic login and no purchase.
// The Student Center shop is retired: its former vendors live their own schedule and
// neither former counter nor the former terrace entry may offer a shop.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {startSmoke,TIMEOUT_MS} from './harness.mjs';
import {configureStudentCampusFixture,captureStudentPixels} from './student-center-campus-smoke.mjs';
const output=process.env.NPC_SHOP_CAMPUS_OUTPUT||'test-results/npc-shop-campus';
await mkdir(output,{recursive:true});
const report={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),result:'running',scope:'Actual campus and NPC runtime, offline signed-out context actions at the retired shop positions; fixture initial player placements, no walking or authenticated purchase claim',vendors:[]};
let smoke,page;
try{
 if(process.env.NPC_SHOP_HEAD_SHA)assert.equal(report.head,process.env.NPC_SHOP_HEAD_SHA);
 smoke=await startSmoke();
 for(const index of [0,1]){
  page=await smoke.context.newPage();const fatal=smoke.watch(page);
  const evaluate=(fn,arg)=>Promise.race([page.evaluate(fn,arg),fatal]);
  await page.goto(`${smoke.origin}/campus/?campusLife=roster&envTime=day&envWeather=clear`,{waitUntil:'domcontentloaded',timeout:TIMEOUT_MS});
  await Promise.race([page.waitForFunction(()=>{const s=window.__INHAGAME_P0__?.getStatus?.();return s?.renderer==='UNAVAILABLE'||s?.loading?.finished&&s.npcTest?.status==='READY';},null,{timeout:TIMEOUT_MS}),fatal]);
  assert.equal(await evaluate(()=>window.__INHAGAME_P0__.getStatus().renderer),'WebGL2');
  await Promise.race([page.waitForFunction(()=>window.__INHAGAME_ENVIRONMENT__?.status?.().settled&&window.__INHAGAME_ENVIRONMENT__?.status?.().weatherSettled,null,{timeout:TIMEOUT_MS}),fatal]);
  const vendor=await evaluate(async index=>{
   const [{STUDENT_CENTER_VENDORS},{WALK_SHAPE},{studentConnectedFrame},{createStudentConnectedWalk}]=await Promise.all([import('/src/shop/student-center-vendors.js'),import('/src/player-dimensions.js'),import('/src/student-center-frame.js'),import('/src/student-center-connected.js')]);
   const v=STUDENT_CENTER_VENDORS[index],d=window.__INHAGAME_P0__;
   const matches=[];const visit=e=>{if(e.name===`NPC_TEST_HUMAN_${v.npcId}`)matches.push(e);e.children.forEach(visit);};visit(d.app.root);
   if(matches.length!==1)throw Error(`Expected one existing avatar for ${v.npcId}, got ${matches.length}`);
   const avatar=matches[0],p=avatar.getLocalPosition(),actor=d.getStatus().npcTest.purposeful?.[v.npcId];
   if(!actor?.visible||!avatar.enabled)throw Error('Former vendor is not living the shared campus schedule');
   if(Math.hypot(p.x-actor.position.x,p.z-actor.position.z)>.2)throw Error('Former vendor avatar is not at its scheduled position');
   if(Math.hypot(p.x-v.position.x,p.z-v.position.z)<5)throw Error('Former vendor is still pinned to the retired counter');
   if(!avatar.findComponents('render').some(r=>r.meshInstances.length))throw Error('Former vendor has no render meshes');
   // Explicit initial placement near the shelf; production update and context arbitration stay live.
   const approach=studentConnectedFrame().toWorld([v.local[0],v.local[1],-.7]);
   const clearance=createStudentConnectedWalk({space:'world'}).inspect(approach[0],approach[2],approach[1]);
   if(!clearance.clear||!clearance.supported)throw Error('Vendor approach lacks actual body clearance/support');
   d.player.setLocalPosition(approach[0],approach[1]+WALK_SHAPE.footOffset,approach[2]);
   d.controller.velocityY=0;d.controller.grounded=true;
   return {...v,approach,clearance,actor:{activity:actor.activity,destination:actor.destination},actualAvatar:{name:avatar.name,position:[p.x,p.y,p.z],renderComponents:avatar.findComponents('render').length}};
  },index);
  const noShop=async place=>{
   await page.waitForTimeout(400);
   const action=await evaluate(()=>{const d=window.__INHAGAME_P0__,a=d.contextActions.active;return{id:a?.id??null,label:a?.label??null,panelOpen:d.shopPanel.open,
    entry:['open-shop','shop-world-label'].filter(id=>document.getElementById(id))};});
   assert.doesNotMatch(`${action.id} ${action.label}`,/shop|vendor|상점/,`${place}: no retired shop action`);
   assert.deepEqual(action.entry,[],'retired shop entry markup stays removed');assert.equal(action.panelOpen,false);
   await page.keyboard.press('f');assert.equal(await evaluate(()=>window.__INHAGAME_P0__.shopPanel.open),false,`${place}: F opens no shop`);
   // F may start a neighbour's ordinary conversation there; leave it before continuing.
   await page.keyboard.press('Escape');
   await Promise.race([page.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled,null,{timeout:TIMEOUT_MS}),fatal]);
   return action;
  };
  const action=await noShop('former counter');
  // The former terrace entry is checked from its own trigger position as well.
  await evaluate(async()=>{
   const [{STUDENT_CENTER_SHOP_ENTRY:entry},{roadviewGroundHeight},{WALK_SHAPE}]=await Promise.all([import('/src/shop/shop-world-interaction.js'),import('/src/roadview-layout.js'),import('/src/player-dimensions.js')]);
   const d=window.__INHAGAME_P0__;d.player.setLocalPosition(entry.x,(roadviewGroundHeight(entry.x,entry.z)??0)+WALK_SHAPE.footOffset,entry.z);d.controller.velocityY=0;d.controller.grounded=true;
  });
  const terrace=await noShop('former terrace');
  // Reuse established full-campus ownership checks, then freeze unrelated callbacks for a stable frame.
  const ownership=await evaluate(configureStudentCampusFixture);
  await evaluate(id=>{const q=window.__studentCampusQA,c=q.camera,p=q.d.app.root.findByName(`NPC_TEST_HUMAN_${id}`).getPosition();c.setPosition(p.x+2.8,p.y+2.2,p.z+3.6);c.lookAt(p.x,p.y+.9,p.z);q.d.app.renderNextFrame=true;},vendor.npcId);
  await evaluate(id=>{window.__INHAGAME_P0__.app.root.findByName(`NPC_TEST_HUMAN_${id}`).enabled=false;},vendor.npcId);
  const control=await evaluate(captureStudentPixels,{});
  await evaluate(id=>{window.__INHAGAME_P0__.app.root.findByName(`NPC_TEST_HUMAN_${id}`).enabled=true;},vendor.npcId);
  const pixels=await evaluate(captureStudentPixels,{compare:true});
  assert.equal(pixels.glError,0);assert.equal(pixels.contextLost,false);assert.ok(pixels.quantizedColors>8&&pixels.luminanceStddev>2,'Nonblank campus frame');
  assert.ok(pixels.changed>30,'Actual former vendor must visibly change the campus frame');
  await page.screenshot({path:`${output}/${vendor.npcId}.png`});
  report.vendors.push({vendor,action,terrace,ownership,control,pixels,screenshot:`${vendor.npcId}.png`});await page.close();page=null;
 }
 report.problems=smoke.problems;assert.deepEqual(smoke.problems,[]);assert.equal(report.vendors.length,2);report.result='pass';console.log('PASS: both former vendors live on campus and no retired shop entry remains');
}catch(error){report.result='fail';report.error=error.stack;await page?.screenshot({path:`${output}/failure.png`}).catch(()=>{});throw error;}
finally{await smoke?.close();await writeFile(`${output}/result.json`,JSON.stringify(report,null,2)+'\n');}

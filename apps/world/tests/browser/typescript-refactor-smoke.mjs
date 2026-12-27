import { enableBiryongEntryForQa } from './biryong-entry-qa-fixture.mjs';
// Offline actual campus boot, movement and navigation. No live backend.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {startSmoke,TIMEOUT_MS} from './harness.mjs';
const output=process.env.REFACTOR_QA_OUTPUT||'test-results/typescript-refactor';
await mkdir(output,{recursive:true});
const report=[];
const worldRoot=process.env.REFACTOR_WORLD_ROOT;
const only=process.env.REFACTOR_VIEWPORT;
for(const [name,viewport,mobile] of [['desktop',{width:1280,height:720},false],['portrait',{width:390,height:844},true]]){
 if(only&&name!==only)continue;
 const result={name,viewport,mobile,status:'RUNNING',steps:[]};report.push(result);
 const smoke=await startSmoke({worldRoot,viewport,contextOptions:{deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true}});
      await enableBiryongEntryForQa(smoke);
 try{
  const page=await smoke.context.newPage(),fatal=smoke.watch(page);
  await page.goto(smoke.origin+'/campus/?lobby=1&envTime=day&envWeather=clear',{waitUntil:'domcontentloaded',timeout:TIMEOUT_MS});
  await Promise.race([page.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus()?.loading?.finished,null,{timeout:TIMEOUT_MS}),fatal]);
  assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.getStatus().renderer),'WebGL2');result.steps.push('boot');console.log(name,'booted');
  const entry=page.locator('#main-gate-start');await (mobile?entry.tap():entry.click());
  await Promise.race([page.waitForFunction(()=>{const d=window.__INHAGAME_P0__;return !d.lobbyWorld.active&&!d.lobbyTransition.active&&d.controller.inputEnabled;},null,{timeout:TIMEOUT_MS}),fatal]);
  result.steps.push('entry');console.log(name,'entered');
  // Verify the extracted owner registry through real HUD → journal handoff, not just boot.
  const expectFocus=async (owner,movement)=>page.waitForFunction(({owner,movement})=>{
    const focus=window.__INHAGAME_P0__.getStatus().inputFocus;
    return focus.movement===movement && (owner===null?focus.activeClaimCount===0:focus.topOwners.includes(owner));
  },{owner,movement},{timeout:TIMEOUT_MS});
  await expectFocus(null,true);
  const menu=page.locator('#hud-menu-toggle');
  await (mobile?menu.tap():menu.click());
  await expectFocus('hud-menu',false);
  const journal=page.locator('#open-quest-journal');
  await (mobile?journal.tap():journal.click());
  await page.locator('#quest-journal-panel').waitFor({state:'visible'});
  await expectFocus('quest-journal',false);
  assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.getStatus().inputFocus.owners.hudMenu),false);
  const closeJournal=page.locator('#quest-journal-panel .profile-close');
  await (mobile?closeJournal.tap():closeJournal.click());
  await expectFocus(null,true);
  result.steps.push('menu-focus','quest-handoff','focus-release');
  console.log(name,'modal focus cycle');
  if(process.env.REFACTOR_UI_CHECK==="1"){
    // Existing native HUD menu opens the guest inventory, wardrobe and mobility UI, without
    // inventing membership or performing a purchase/equip/summon. Open next via existing
    // debug methods to exercise actual synchronous mutual exclusion and focus handoff.
    await (mobile?menu.tap():menu.click());
    const invBtn=page.locator("#open-inventory");
    await (mobile?invBtn.tap():invBtn.click());
    await page.locator("#inventory-panel").waitFor({state:"visible"});
    await expectFocus("inventory",false);result.steps.push("inventory-native-open");
    await page.evaluate(()=>window.__INHAGAME_P0__.wardrobePanel.setOpen(true));
    await expectFocus("wardrobe",false);
    await page.locator("#inventory-panel").waitFor({state:"hidden"});
    await page.locator("#wardrobe-panel").waitFor({state:"visible"});result.steps.push("wardrobe-handoff");
    await page.evaluate(()=>window.__INHAGAME_P0__.wardrobePanel.setOpen(false));
    await expectFocus(null,true);await (mobile?menu.tap():menu.click());
    const mobilityBtn=page.locator("#open-mobility-book");await (mobile?mobilityBtn.tap():mobilityBtn.click());
    await expectFocus("mobility-book",false);
    await page.locator("#wardrobe-panel").waitFor({state:"hidden"});result.steps.push("mobility-handoff");
    const closeMobility=page.locator("#mobility-book-panel .profile-close");await (mobile?closeMobility.tap():closeMobility.click());
    await expectFocus(null,true);result.steps.push("commerce-focus-release");
    const nearby=page.locator("#nearby-toggle");
    await (mobile?nearby.tap():nearby.click());
    await page.locator("#nearby-panel").waitFor({state:"visible"});
    await expectFocus("nearby-panel",false);
    await page.evaluate(()=>window.__INHAGAME_P0__.nearbyPanel.setOpen(false));await expectFocus(null,true);
    result.steps.push("social-nearby-focus");
    const debug=await page.evaluate(()=>{const d=window.__INHAGAME_P0__,s=d.getStatus();return {renderer:s.renderer,space:s.space,focus:s.inputFocus,maps:["minimap","fullMap"].every(k=>Object.hasOwn(s,k)),separate:!!window.__INHA_WORLD_RUNTIME_DIAGNOSTICS__?.status};});
    assert.equal(debug.renderer,"WebGL2");assert.equal(debug.space,"campus");assert.equal(debug.focus.movement,true);assert.equal(debug.maps,true);assert.equal(debug.separate,true);
    result.steps.push("debug-status-readback");console.log(name,"commerce/social/debug cycles");
  }

  if(process.env.REFACTOR_ENV_PHOTO_CHECK==="1"){
    // Actual preview-only environment API: synthetic local weather, no real-world writes.
    const setWeather=async value=>{
      await page.evaluate(w=>window.__INHAGAME_ENVIRONMENT__.setWeather(w,{immediate:true}),value);
      await page.waitForFunction(w=>window.__INHAGAME_ENVIRONMENT__.status().targetWeather.toUpperCase()===w,value.toUpperCase(),{timeout:TIMEOUT_MS});
    };
    await setWeather('rain');result.steps.push('environment-rain');
    await setWeather('snow');result.steps.push('environment-snow');
    await setWeather('clear');result.steps.push('environment-clear');
    assert.ok(await page.evaluate(()=>window.__INHAGAME_SKY__?.status()&&window.__INHAGAME_WORLD_TIME_HUD__?.status()));
    const phone=page.locator('#phone-toggle');await (mobile?phone.tap():phone.click());
    await expectFocus('smartphone',false);
    const cameraApp=page.locator('.smartphone-app[data-app-id="camera"]');
    await (mobile?cameraApp.tap():cameraApp.click());
    await page.waitForFunction(()=>window.__INHAGAME_P0__.photoMode.active,null,{timeout:TIMEOUT_MS});
    await expectFocus('photo-mode',false);result.steps.push('phone-camera-handoff');
    const shape=await page.locator('#application').evaluate(c=>({width:c.width,height:c.height}));
    const shutter=page.locator('[data-photo-control="capture"]');
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:TIMEOUT_MS}),mobile?shutter.tap():shutter.click()]);
    const path=output+'/'+name+'-photo.png';await download.saveAs(path);
    assert.equal(await download.failure(),null);
    const png=await readFile(path);
    assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.equal(png.readUInt32BE(16),shape.width);assert.equal(png.readUInt32BE(20),shape.height);
    await page.waitForFunction(()=>!window.__INHAGAME_P0__.getStatus().photoMode.panel.busy,null,{timeout:TIMEOUT_MS});
    result.steps.push('guest-photo-png');
    const photoClose=page.locator('[data-photo-control="close"]');await (mobile?photoClose.tap():photoClose.click());
    await page.waitForFunction(()=>!window.__INHAGAME_P0__.photoMode.active && window.__INHAGAME_P0__.smartphone.shell.state==='HOME',null,{timeout:TIMEOUT_MS});
    await expectFocus('smartphone',false);result.steps.push('photo-return-to-phone');
    const phoneClose=page.getByRole('button',{name:'스마트폰 닫기',exact:true});await (mobile?phoneClose.tap():phoneClose.click());
    await expectFocus(null,true);result.steps.push('phone-focus-release');
    console.log(name,'environment and photo/phone cycle');
  }

  // Real World guest panels, same shared client, no login or server mutations.
  for(const [id,owner,statusKey] of [['daily-quiz','daily-quiz','dailyQuiz'],['attendance','attendance','attendance']]){
    await (mobile?menu.tap():menu.click());
    await expectFocus('hud-menu',false);
    const button=page.locator('#open-'+id);
    await (mobile?button.tap():button.click());
    const panel=page.locator('#'+id+'-panel');
    await panel.waitFor({state:'visible'});
    const hosted=await panel.getAttribute('data-phone-hosted')==='true';
    await expectFocus(hosted?'smartphone':owner,false);
    if(hosted) assert.equal(await page.evaluate(key=>window.__INHAGAME_P0__.getStatus().inputFocus.owners[key],statusKey),false);
    assert.match(await panel.innerText(),/로그인한 INHAGAME 계정만/);
    const status=await page.evaluate(key=>window.__INHAGAME_P0__.getStatus()[key],statusKey);
    assert.equal(status.state,'SIGNED_OUT');assert.equal(status.accountBound,false);assert.equal(status.pending,false);
    const close=panel.locator('.profile-close');
    await (mobile?close.tap():close.click());
    if(hosted){
      await expectFocus('smartphone',false);
      const phoneClose=page.getByRole('button',{name:'스마트폰 닫기',exact:true});
      await (mobile?phoneClose.tap():phoneClose.click());
    }
    await expectFocus(null,true);
    result.steps.push(id+'-guest-focus');
  }
  // Direct debug entry exercises the existing unhosted World panel wiring.
  // Signed-out life skill content remains hidden in the normal menu; no account is fabricated.
  for(const [panelKey,id,owner] of [['dailyQuizPanel','daily-quiz','daily-quiz'],['attendancePanel','attendance','attendance'],['lifeSkillBookPanel','life-skill-book','life-skill-book']]){
    await page.evaluate(key=>window.__INHAGAME_P0__[key].setOpen(true),panelKey);
    await page.locator('#'+id+'-panel').waitFor({state:'visible'});
    await expectFocus(owner,false);
    for(const peer of ['daily-quiz','attendance','life-skill-book'].filter(key=>key!==id))
      await page.locator('#'+peer+'-panel').waitFor({state:'hidden'});
    result.steps.push(id+'-unhosted-focus');
  }
  // Fishing is unavailable to guests. Only the existing direct debug UI entry
  // is exercised, never a simulated account/attempt or real server reward.
  await page.evaluate(async()=>{const d=window.__INHAGAME_P0__;const {FISHING_SPOTS}=await import('/src/activity/fishing-spots.js');d.fishingPanel.setOpen(true,FISHING_SPOTS[0]);});
  await page.locator('#fishing-panel').waitFor({state:'visible'});
  await page.locator('#life-skill-book-panel').waitFor({state:'hidden'});
  await expectFocus('fishing',false);
  const fishingOpen=await page.evaluate(()=>window.__INHAGAME_P0__.getStatus().fishing);
  assert.equal(fishingOpen.panel.open,true);assert.equal(fishingOpen.visuals.open,true);
  assert.equal(fishingOpen.state,'SIGNED_OUT');assert.equal(fishingOpen.accountBound,false);
  result.steps.push('fishing-guest-handoff');
  await page.evaluate(()=>window.__INHAGAME_P0__.fishingPanel.setOpen(false));
  await expectFocus(null,true);
  assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.getStatus().fishing.visuals.open),false);
  result.steps.push('fishing-focus-release');
  console.log(name,'daily guest panel cycles');
  const start=await page.evaluate(()=>{const p=window.__INHAGAME_P0__.player.getLocalPosition();return [p.x,p.z];});
  const moved=()=>page.waitForFunction(([x,z])=>{const p=window.__INHAGAME_P0__.player.getLocalPosition();return Math.hypot(p.x-x,p.z-z)>1.5;},start,{timeout:30000});
  if(mobile){
    const thumb=await page.locator('#joystick').boundingBox();assert.ok(thumb);
    const cdp=await smoke.context.newCDPSession(page);
    const center={x:thumb.x+thumb.width/2,y:thumb.y+thumb.height/2,id:1};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[center]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...center,y:thumb.y+thumb.height*.1}]});
    try{await Promise.race([moved(),fatal]);}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    await cdp.detach();
  }else{
    await page.keyboard.down('KeyW');try{await Promise.race([moved(),fatal]);}finally{await page.keyboard.up('KeyW');}
  }
  result.steps.push('movement');console.log(name,'moved');
  const mapButton=page.locator('#minimap-open-map');
  await (mobile?mapButton.tap():mapButton.click());
  await page.locator('#full-map-panel').waitFor({state:'visible'});
  const query=page.locator('.full-map-search-input');
  await query.fill('본관');
  await query.press('Enter');
  const setDestination=page.locator('#full-map-set-destination');
  await (mobile?setDestination.tap():setDestination.click());
  const guidance=await page.evaluate(()=>{
    const d=window.__INHAGAME_P0__,p=d.player.getLocalPosition(),snap=d.navigation.getSnapshot();
    return {start:[p.x,p.z],status:snap.status,route:snap.routePoints?.length??0,destination:snap.destination?.id,mapSourceId:snap.destination?.mapSourceId};
  });
  assert.equal(guidance.status,'GUIDING');assert.equal(guidance.destination,'poi:poi.main-hall');assert.equal(guidance.mapSourceId,'campus');assert.ok(guidance.route>=2);
  result.guidance=guidance;result.movement=Math.hypot(guidance.start[0]-start[0],guidance.start[1]-start[1]);result.steps.push('map-search','map-destination');
  const autoButton=page.locator('#full-map-auto-move');
  await (mobile?autoButton.tap():autoButton.click());
  await page.locator('#full-map-panel').waitFor({state:'hidden'});
  await page.waitForFunction(()=>window.__INHAGAME_P0__.playerAutoMove.snapshot().status==='MOVING',null,{timeout:TIMEOUT_MS});
  result.steps.push('map-auto-start');console.log(name,'map navigation cycle');
  await page.locator('#auto-move-hud').waitFor({state:'visible'});
  assert.equal(await page.locator('#auto-move-hud').getAttribute('data-status'),'MOVING');
  if(mobile){
    const stick=await page.locator('#joystick').boundingBox();assert.ok(stick);
    const cdp=await smoke.context.newCDPSession(page);
    const point={x:stick.x+stick.width/2,y:stick.y+stick.height/2,id:1};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
  }else{await page.keyboard.press('KeyA');}
  await page.waitForFunction(()=>window.__INHAGAME_P0__.playerAutoMove.snapshot().status==='PAUSED',null,{timeout:TIMEOUT_MS});
  assert.equal(await page.locator('#auto-move-hud').getAttribute('data-status'),'PAUSED');
  const resume=page.locator('#auto-move-resume');
  await (mobile?resume.tap():resume.click());
  await page.waitForFunction(()=>window.__INHAGAME_P0__.playerAutoMove.snapshot().status==='MOVING',null,{timeout:TIMEOUT_MS});
  await page.evaluate(()=>window.__INHAGAME_P0__.navigation.clearDestination('cancel'));
  await page.waitForFunction(()=>window.__INHAGAME_P0__.playerAutoMove.snapshot().status==='CANCELLED',null,{timeout:TIMEOUT_MS});
  await page.locator('#auto-move-hud').waitFor({state:'hidden'});
  result.steps.push('auto-move','manual-pause','resume','cancel');result.errors=[...smoke.problems];console.log(name,'auto-move cycle');

  if(process.env.REFACTOR_REGION_CHECK==="1"){
    // Existing debug transition entry; no real account or changed eligibility policy.
    assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.biryongRealm.enter()),true);
    await Promise.race([page.waitForFunction(()=>{const r=window.__INHAGAME_P0__?.biryongRealm;return r?.inBiryong&&!r.busy;},null,{timeout:TIMEOUT_MS}),fatal]);
    await expectFocus(null,true);
    result.steps.push('biryong-enter');
    // The existing travel contract deliberately rejects a reverse hop for 800 ms.
    const cooldown=await page.evaluate(async()=> (await import('/src/biryong/biryong-realm-transition.js')).BIRYONG_REGION_TRANSITION_COOLDOWN_MS);
    await page.waitForTimeout(cooldown+50);
    assert.equal(await page.evaluate(()=>window.__INHAGAME_P0__.biryongRealm.returnToCampus()),true);
    await Promise.race([page.waitForFunction(()=>{const r=window.__INHAGAME_P0__?.biryongRealm;return r?.inCampus&&!r.busy;},null,{timeout:TIMEOUT_MS}),fatal]);
    await expectFocus(null,true);result.steps.push('biryong-return');console.log(name,'Biryong round trip');
  }
  assert.deepEqual(smoke.problems,[]);result.status='PASS';
  await page.screenshot({path:output+'/'+name+'.png',timeout:TIMEOUT_MS});
  result.errors=smoke.problems;
 }catch(e){result.status='FAIL';result.error=String(e.stack||e);result.errors=smoke.problems;console.error(name,result.error);}
 finally{await smoke.close();await writeFile(output+'/report.json',JSON.stringify(report,null,2));}
}

if(report.some(r=>r.status!=='PASS'))process.exitCode=1;

// Exact-head hosted C04 acceptance. The normal app renders; only the server clock
// response and inspection camera are fixtures. No production network requests.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {C04_VIEWPORTS,assertC04Hosted,assertC04Frame,withoutClockTimeouts} from './npc-c04-browser-qa.mjs';
import {worldTimePayload,NPC_WORLD_EPOCH_MS as E,NPC_WORLD_PERIOD_MS as P} from '../../npc-factory/npc-world-time-contract.mjs';
import {createNpcNavigator} from '../../npc-factory/dev-navigation.mjs';
import {createPurposefulRoster} from '../../npc-factory/purposeful-roster.mjs';
import {mergeCampusPopulation} from '../../npc-factory/npc-campus-expansion.mjs';
import {bindSharedSchedule} from '../../npc-factory/npc-shared-schedule.mjs';
assertC04Hosted(process.env);
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(head,process.env.EXPECTED_C04_HEAD);
const name=process.env.C04_VIEWPORT,config=C04_VIEWPORTS[name];
const output=process.env.C04_OUTPUT||`test-results/npc-c04/${name}`;
await mkdir(output,{recursive:true});
const report={head,viewport:name,dimensions:config,result:'RUNNING',scenes:[],limitations:['Offline Chromium/SwiftShader; not physical-device performance.','Pixels require independent review; state assertions alone do not establish natural pose or camera-lens direction.']};
const reportPath=path.join(output,'report.json');
const flush=()=>writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
await writeFile(path.join(output,'head.txt'),head+'\n');await flush();
const watchdog=setTimeout(()=>{report.result='FAIL';report.error='C04 overall 18-minute deadline';writeFileSync(reportPath,JSON.stringify(report,null,2));process.exit(1)},18*60_000);
const read=async file=>JSON.parse(await readFile(new URL('../../npc-factory/data/'+file,import.meta.url),'utf8'));
const {batch}=mergeCampusPopulation(await read('repaired/INKYUNG-20-A-R1.json'),await read('fixtures/public-roster.json'),await read('expansion/CAMPUS-28-P2A.json'));
const navigator=createNpcNavigator(batch),roster=bindSharedSchedule(createPurposefulRoster(batch,navigator),navigator,()=>E+2*P);
function arrival(id){let lo=0,hi=899;for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(roster.get(id).controller.sample(E+2*P+mid*1000).phase==='MOVING')lo=mid;else hi=mid}return hi}
const ids=['INKYUNG-NPC-009','INKYUNG-NPC-010'];
const arrivalById=Object.fromEntries(ids.map(id=>[id,arrival(id)]));report.lunchArrivalSeconds=arrivalById;
// How long before the NPC arrives or leaves a still observation starts. One reviewed picture takes up to
// 28 seconds of World time on a slow runner and must end in the activity in which it began.
const APPROACH_LEAD_SECONDS=30,DEPARTURE_LEAD_SECONDS=50;
// A still 'approach' frame needs a walk that outlasts slow hosted rendering. A shorter real
// walk (the Student Center dwell spot is now beside 010's bench) is traced frame by frame instead.
const LONG_WALK_SECONDS=35,longWalk=id=>arrivalById[id]>LONG_WALK_SECONDS;
assert.ok(ids.some(longWalk),'at least one NPC still walks far enough for a still approach frame');
assert.ok(ids.every(id=>arrivalById[id]>1),'every NPC really walks to its lunch place');
let smoke,page;let serverTime=E+2*P+799000,cycle=0;
try {
  const {startSmoke}=await import('./harness.mjs');
  smoke=await startSmoke({viewport:{width:config.width,height:config.height},contextOptions:{isMobile:config.mobile,hasTouch:config.mobile,deviceScaleFactor:1}});
  page=await smoke.context.newPage();const fatal=smoke.watch(page);
  page.setDefaultTimeout(90000);
  // Measured in the page: a frame that blocks it for seconds delays the request itself, so
  // from outside the clock's timeout looks like an abort after 1 ms.
  await page.addInitScript(()=>{
    window.__C04_CLOCK_ABORTS__=[];const send=window.fetch;
    window.fetch=function(input,options){
      if(input==='/api/world-time'&&options?.signal){const start=performance.now();options.signal.addEventListener('abort',()=>window.__C04_CLOCK_ABORTS__.push(Math.round(performance.now()-start)));}
      return send.apply(this,arguments);
    };
  });
  await page.route('**/api/world-time',route=>route.fulfill({status:200,contentType:'application/json',headers:{'cache-control':'no-store'},body:JSON.stringify(worldTimePayload(serverTime))}));
  await page.goto(smoke.origin+'/campus/?npcSync=ng2&envTime=day&envWeather=clear',{waitUntil:'domcontentloaded',timeout:120000});
  await Promise.race([page.waitForFunction(()=>{const n=window.__INHAGAME_P0__?.getStatus?.().npcTest;return n?.shared_schedule?.state==='SYNCED'&&n?.purposeful_count===46&&n.purposeful['INKYUNG-NPC-009']?.activity==='PHOTO'&&n.purposeful['INKYUNG-NPC-010']?.activity==='RESTING'},null,{timeout:120000}),fatal]);
  await page.evaluate(()=>{window.__C04_QA_FRAMES__=0;window.__INHAGAME_P0__.app.on('postrender',()=>window.__C04_QA_FRAMES__++)});
  // Reviewed pictures always use the original graphics. Where only time or positions are read, the
  // same live World is drawn with the game's own lowest setting instead: at 1.7 s for one full desktop
  // frame, a hosted runner answers the World clock too late for the clock's own 2 s limit, and a
  // walk of 4 seconds gets two or three frames by chance. No check is relaxed for it.
  const graphics=()=>page.evaluate(()=>{const {fps,...status}=window.__INHAGAME_P0__.graphics.status(),g=window.__INHAGAME_P0__.app.graphicsDevice;return {...status,width:g.width,height:g.height}});
  const setGraphics=value=>page.evaluate(value=>{if(!window.__INHAGAME_P0__.graphics.setPreference(value))throw Error('graphics setting refused: '+value);return window.__C04_QA_FRAMES__},value);
  async function withLightGraphics(run){
    const original=await graphics();
    if(original.tier==='very_low')return run();
    try{
      const before=await setGraphics('very_low');
      await Promise.race([page.waitForFunction(n=>window.__C04_QA_FRAMES__-n>=3,before,{timeout:60000}),fatal]);
      return await run();
    }finally{
      await setGraphics(original.preference);
      assert.deepEqual(await graphics(),original,'reviewed pictures use the original graphics again');
    }
  }
  async function syncTo(period,seconds){
    // Each observation advances one complete day. Never move the monotonic clock backwards.
    serverTime=E+(++cycle*5+period)*P+Math.round(seconds*1000);
    await withLightGraphics(async()=>{
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await Promise.race([page.waitForFunction(target=>{const c=window.__INHAGAME_P0__?.getStatus?.().npcTest?.shared_schedule;return c?.state==='SYNCED'&&c.frameServerNowMs>=target&&c.frameServerNowMs<target+12000},serverTime,{timeout:15000}),fatal]);
    });
  }
  async function capture(id,phase,label){
    // Inspection camera only: retain the actual NPC, props, benches and every HUD.
    // Keep the guest fallback avatar out of the shot instead of hiding any entity.
    await page.evaluate(id=>{
      const d=window.__INHAGAME_P0__,s=d.getStatus().npcTest.purposeful[id];
      d.player.setLocalPosition(s.position.x+5,d.controller.groundY,s.position.z+5);
      if(window.__C04_CAMERA__)d.app.off('prerender',window.__C04_CAMERA__);
      window.__C04_CAMERA__=()=>{const v=d.app.root.findByName('NPC_TEST_HUMAN_'+id),p=v.getPosition();
        d.orbit.camera.setPosition(p.x+2.4,p.y+1.2,p.z+(id.endsWith('009')?1.8:-1.8));
        d.orbit.camera.lookAt(p.x,p.y+.45,p.z);};
      d.app.on('prerender',window.__C04_CAMERA__);window.__C04_CAMERA__();
      window.__C04_CAPTURE_START__=window.__C04_QA_FRAMES__;
    },id);
    await Promise.race([page.waitForFunction(()=>window.__C04_QA_FRAMES__-window.__C04_CAPTURE_START__>=3,null,{timeout:30000}),fatal]);
    if(phase==='ACTING'&&id.endsWith('009'))await page.waitForFunction(()=>window.__INHAGAME_P0__.app.root.findByName('NPC_TEST_HUMAN_INKYUNG-NPC-009')?.findByName('NPC_Activity_compact_camera')?.enabled===true,null,{timeout:15000});
    // Close up, the generated model replaces the distant one and blends into its photo pose. For that
    // one blend the lens points elsewhere, so review it once the generated photo pose is held.
    if(phase==='ACTING'&&id.endsWith('009'))await page.waitForFunction(()=>{const layer=window.__INHAGAME_P0__.app.root.findByName('REFRESH_INKYUNG-NPC-009')?.anim?.baseLayer;return layer?.activeState==='Campus_Photo'&&!layer.transitioning},null,{timeout:15000});
    const frame=await page.evaluate(async id=>{
      const [{SEAT_ANCHORS,SEAT_TOP_Y},{roadviewGroundHeight},{INKYUNG_PHOTO_POINT},{NPC_ACTIVITY_PROPS},{NPC_SEAT_ANCHOR_MODEL_Y}]=await Promise.all([import('/src/seat-anchors.js'),import('/src/roadview-layout.js'),import('/src/photo/inkyung-photo-point.js'),import('/src/life-props.js'),import('/npc-factory/npc-dimensions.mjs')]);
      const {trianglePenetratesBox}=await import('/tests/browser/npc-c04-geometry.mjs');
      const {POND_TREE_SEATING}=await import('/src/roadview-layout.js');
      const d=window.__INHAGAME_P0__,n=d.getStatus().npcTest,s=n.purposeful[id],v=d.app.root.findByName('NPC_TEST_HUMAN_'+id),p=v.getLocalPosition(),q=v.getLocalRotation(),seat=SEAT_ANCHORS.find(a=>a.id==='SEAT_INKYUNG_TREE_1_A'),target=INKYUNG_PHOTO_POINT.lookAt;
      const projected=v.getPosition().clone();projected.y+=.5;const screen=d.orbit.camera.camera.worldToScreen(projected);
      const world=v.getPosition(),corners=[];
      for(const x of [-.35,.35])for(const z of [-.35,.35])for(const y of [0,2.37*v.getLocalScale().y]){
        const point=world.clone();point.x+=x;point.y+=y;point.z+=z;corners.push(d.orbit.camera.camera.worldToScreen(point));}
      const left=Math.min(...corners.map(p=>p.x)),top=Math.min(...corners.map(p=>p.y));
      const avatarBounds={x:left,y:top,width:Math.max(...corners.map(p=>p.x))-left,height:Math.max(...corners.map(p=>p.y))-top};
      const hud=[...document.querySelectorAll('#inkyung-living-moment,#minimap,#quest-hud,#tour,.campus-topbar > *,.social-cluster > button,#joystick,#run,#jump,#transport-action')].filter(e=>{const c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&Number(c.opacity)>0}).map(e=>{const r=e.getBoundingClientRect();return {id:e.id||e.className,x:r.x,y:r.y,width:r.width,height:r.height}}).filter(r=>r.width>0&&r.height>0);
      const prop=v.findByName('NPC_Activity_'+NPC_ACTIVITY_PROPS.PHOTO.id);
      let photoLensAlignment=null,photoLensVertical=null;
      if(prop?.enabled){const f=prop.getWorldTransform().transformVector(world.clone().set(0,0,1)).normalize();
        const dx=target.x-s.position.x,dz=target.z-s.position.z;
        photoLensAlignment=(f.x*dx-f.z*dz)/Math.hypot(dx,dz)/Math.hypot(f.x,f.z);photoLensVertical=f.y;}
      let seatGeometry=null;
      if(id.endsWith('010')&&s.phase==='ACTING'){
        const yaw=seat.yaw*Math.PI/180,front={x:Math.sin(yaw),z:Math.cos(yaw)},side={x:Math.cos(yaw),z:-Math.sin(yaw)};
        const centre={x:seat.position.x-front.x*.08,z:seat.position.z-front.z*.08,y:roadviewGroundHeight(seat.position.x,seat.position.z)+POND_TREE_SEATING.slabY};
        let penetrations=0,triangles=0,torsoBottom=Infinity;
        for(const name of ['Torso','Hips','TrouserLeg_-1','TrouserLeg_1','Shoe_-1','Shoe_1']){
          for(const mesh of v.findByName(name).render.meshInstances){
            const positions=[],indices=[];mesh.mesh.getPositions(positions);mesh.mesh.getIndices(indices);
            const vertices=[];for(let i=0;i<positions.length;i+=3){
              const w=mesh.node.getWorldTransform().transformPoint(world.clone().set(...positions.slice(i,i+3)));
              if(name==='Torso')torsoBottom=Math.min(torsoBottom,w.y);
              const dx=w.x-centre.x,dz=-w.z-centre.z;
              vertices.push([dx*side.x+dz*side.z,w.y-centre.y,dx*front.x+dz*front.z]);}
            const primitive=mesh.mesh.primitive[0];if(primitive.type!==4)throw Error('C04 geometry requires actual triangles');
            for(let i=primitive.base;i<primitive.base+primitive.count;i+=3){triangles++;
              const tri=[0,1,2].map(k=>vertices[primitive.indexed?indices[i+k]:i+k]);
              if(trianglePenetratesBox(tri,POND_TREE_SEATING.slabSize.map(x=>x/2)))penetrations++;}
          }
        }
        seatGeometry={triangles,penetrations,torsoBottom,contactGap:torsoBottom-(centre.y+POND_TREE_SEATING.slabSize[1]/2)};
      }
      const others=Object.entries(n.purposeful).filter(([other,x])=>other!==id&&x.visible).map(([other,x])=>{
        const otherPosition=d.app.root.findByName('NPC_TEST_HUMAN_'+other).getLocalPosition();
        return {id:other,distance:Math.hypot(otherPosition.x-p.x,otherPosition.z-p.z),sharedDistance:Math.hypot(x.position.x-s.position.x,x.position.z-s.position.z)};}).sort((a,b)=>a.distance-b.distance);
      return {seatGeometry,photoLensAlignment,photoLensVertical,cameraMode:'inspection camera; actual scene and HUD retained',avatarBounds,hud,actor:s,clock:n.shared_schedule,count:n.purposeful_count,renderer:d.getStatus().renderer,renderedFrames:window.__C04_QA_FRAMES__-window.__C04_CAPTURE_START__,viewport:{width:innerWidth,height:innerHeight},screen:{x:screen.x,y:screen.y},render:{enabled:v.enabled,position:{x:p.x,y:p.y,z:p.z},heading:Math.atan2(2*(q.x*q.z+q.w*q.y),1-2*(q.x*q.x+q.y*q.y))*180/Math.PI,seatAnchorY:p.y+NPC_SEAT_ANCHOR_MODEL_Y*v.getLocalScale().y},seat,seatTopY:roadviewGroundHeight(seat.position.x,seat.position.z)+SEAT_TOP_Y,photoTargetYaw:Math.atan2(target.x-s.position.x,target.z-s.position.z)*180/Math.PI,photoPropVisible:v.findByName('NPC_Activity_'+NPC_ACTIVITY_PROPS.PHOTO.id)?.enabled===true,nearest:others.slice(0,3)};
    },id);
    const screenshot=`${name}-${id.slice(-3)}-${label}.png`;
    await page.screenshot({path:path.join(output,screenshot)});
    const afterScreenshot=await page.evaluate(id=>{const n=window.__INHAGAME_P0__.getStatus().npcTest;return {actor:n.purposeful[id],time:n.shared_schedule.frameServerNowMs}},id);
    report.scenes.push({label,id,screenshot,...frame,afterScreenshot});await flush();
    assert.equal(afterScreenshot.actor.phase,phase,'screenshot is bracketed by the same real activity phase');
    assertC04Frame(frame,{id,phase});
    assert.ok(frame.nearest.every(x=>x.distance>=.6),'sampled scene has no target-NPC overlap');
    return frame;
  }
  for(const id of ids)await capture(id,'ACTING','lunch');
  async function traceShortWalk(id){
    // Begin before lunch so the whole walk, from its first step to the seat, is rendered live. The
    // tracer is on before the clock moves, so a late answer of the page cannot hide the first steps.
    let light;
    const trace=await withLightGraphics(async()=>{
      light=await graphics();
      await page.evaluate(id=>{const app=window.__INHAGAME_P0__.app;window.__C04_TRACE__=[];
        window.__C04_TRACER__=()=>{const n=window.__INHAGAME_P0__.getStatus().npcTest,s=n.purposeful[id],v=app.root.findByName('NPC_TEST_HUMAN_'+id),p=v.getLocalPosition();
          window.__C04_TRACE__.push({time:n.shared_schedule.frameServerNowMs,phase:s.phase,activity:s.activity,x:s.position.x,z:s.position.z,renderX:p.x,renderZ:p.z,visible:s.visible&&v.enabled});};
        app.on('postrender',window.__C04_TRACER__);},id);
      try{
        await syncTo(1,896);
        // Frames before the jump belong to an earlier day.
        await Promise.race([page.waitForFunction(target=>{const t=window.__C04_TRACE__.filter(x=>x.time>=target),i=t.findIndex(x=>x.phase==='MOVING');return i>=0&&t.slice(i).some(x=>x.phase==='ACTING')},serverTime,{timeout:45000}),fatal]);
      }finally{await page.evaluate(()=>window.__INHAGAME_P0__.app.off('postrender',window.__C04_TRACER__));}
      return page.evaluate(target=>window.__C04_TRACE__.filter(x=>x.time>=target),serverTime);
    });
    const moving=trace.filter(x=>x.phase==='MOVING');
    (report.shortWalks??=[]).push({id,seconds:arrivalById[id],light,trace});await flush();
    const gaps=trace.slice(1).map((b,i)=>Math.round(b.time-trace[i].time)).sort((a,b)=>a-b);
    console.log('C04 short walk',JSON.stringify({id,viewport:name,movingFrames:moving.length,frames:trace.length,medianGapMs:gaps[gaps.length>>1],maxGapMs:gaps.at(-1),graphics:light.tier,drawn:[light.width,light.height]}));
    assert.notEqual(trace[0].phase,'MOVING','the trace starts before the first step');
    assert.ok(moving.length>=3,'at least three real frames of the walk');
    assert.ok(moving.every(x=>x.visible&&Math.hypot(x.renderX-x.x,x.renderZ-x.z)<.02),'moving renderer follows actual shared position');
    assert.ok(Math.hypot(moving.at(-1).x-moving[0].x,moving.at(-1).z-moving[0].z)>.5,'the walk really covers ground');
    for(let i=1;i<trace.length;i++){const a=trace[i-1],b=trace[i],dt=(b.time-a.time)/1000;
      assert.ok(dt>=0&&Math.hypot(b.x-a.x,b.z-a.z)<=2*dt+.05,'approach is continuous');}
  }
  for(const id of ids){
    if(!longWalk(id)){await traceShortWalk(id);await capture(id,'ACTING','arrived');continue;}
    await syncTo(2,arrivalById[id]-APPROACH_LEAD_SECONDS);const a=await capture(id,'MOVING','approach');await page.waitForTimeout(250);const b=await page.evaluate(id=>{const n=window.__INHAGAME_P0__.getStatus().npcTest;return {state:n.purposeful[id],time:n.shared_schedule.frameServerNowMs}},id);const dt=(b.time-a.clock.frameServerNowMs)/1000;assert.ok(dt>=0&&Math.hypot(b.state.position.x-a.actor.position.x,b.state.position.z-a.actor.position.z)<=2*dt+.05,'approach is continuous');await page.waitForFunction(id=>window.__INHAGAME_P0__.getStatus().npcTest.purposeful[id]?.phase==='ACTING',id,{timeout:45000});await capture(id,'ACTING','arrived');}
  for(const id of ids){await syncTo(2,900-DEPARTURE_LEAD_SECONDS);await capture(id,'ACTING','before-departure');await page.waitForFunction(id=>{const n=window.__INHAGAME_P0__.getStatus().npcTest;return n.period==='evening'&&n.purposeful[id]?.phase==='MOVING'},id,{timeout:(DEPARTURE_LEAD_SECONDS+25)*1000});const a=await capture(id,'MOVING','departure');await page.waitForTimeout(250);const b=await page.evaluate(id=>{const n=window.__INHAGAME_P0__.getStatus().npcTest;return {state:n.purposeful[id],time:n.shared_schedule.frameServerNowMs}},id);const dt=(b.time-a.clock.frameServerNowMs)/1000;assert.ok(dt>=0&&Math.hypot(b.state.position.x-a.actor.position.x,b.state.position.z-a.actor.position.z)<=2*dt+.05,'departure is continuous');}
  report.clockAbortedAfterMs=await page.evaluate(()=>window.__C04_CLOCK_ABORTS__);
  if(report.clockAbortedAfterMs.length){
    console.log('World clock requests aborted after (ms)',JSON.stringify(report.clockAbortedAfterMs));
    await withLightGraphics(()=>page.waitForFunction(()=>window.__INHAGAME_P0__.getStatus().npcTest.shared_schedule.state==='SYNCED',null,{timeout:15000}));
  }
  assert.deepEqual(withoutClockTimeouts(smoke.problems,report.clockAbortedAfterMs),[]);report.result='PASS';report.problems=smoke.problems;await flush();
  const hashes=[];for(const scene of report.scenes){const bytes=await readFile(path.join(output,scene.screenshot));hashes.push(createHash('sha256').update(bytes).digest('hex')+'  '+scene.screenshot)}await writeFile(path.join(output,'SHA256SUMS'),hashes.join('\n')+'\n');
  console.log('C04 actual-browser PASS',JSON.stringify({head,viewport:name,scenes:report.scenes.length}));
}catch(error){report.result='FAIL';report.error=String(error.stack||error);report.problems=smoke?.problems??[];await flush();throw error}finally{clearTimeout(watchdog);await page?.close();await smoke?.close()}

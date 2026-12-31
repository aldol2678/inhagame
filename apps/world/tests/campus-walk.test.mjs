import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createWalkHud, walkAction, walkShortcut } from '../src/ui/campus-walk.js';
import { campusWalkEnabled, campusWalkSettings, updateCampusEntry } from '../src/ui/campus-mode.js';
import { createQuestRuntime } from '../src/quest/quest-runtime.js';
import { createAttendanceClient } from '../src/attendance/attendance-client.js';
import { attendanceReadNotice } from '../src/attendance/attendance-panel.js';

const destination = {id:'poi:poi.main-hall', title:'본관', mapSourceId:'campus'};
const route = {active:true, destination, currentSpaceId:'campus', status:'GUIDING', nextWaypoint:{x:0,z:2}};
const moving = {destinationId:destination.id, active:true, status:'MOVING'};
const paused = {...moving, active:false, status:'PAUSED'};
const guest = {quests:createQuestRuntime().snapshot, signedIn:false, firstTour:true, atGate:true,
  findPlace:id => id === 'poi.main-hall' ? {validPosition:true, title:'본관'} : null};

test('Only a first-time guest near the gate with a valid map gets the Main Hall suggestion', () => {
  assert.equal(walkShortcut(guest).id,'poi.main-hall');
  for (const patch of [{firstTour:false},{atGate:false},{signedIn:true},{findPlace:()=>null},{quests:null},
    {quests:{loading:true}}, {findPlace:()=>({validPosition:false})}]) {
    assert.equal(walkShortcut({...guest,...patch}),null);
  }
});

test('A paused destination wins over an available tracked quest, hidden objectives are never suggested', () => {
  const runtime = createQuestRuntime();
  const quests = runtime.update({quest:{signedIn:true, ready:true, stage:1}});
  assert.equal(walkShortcut({...guest,quests}).kind,'quest');
  const back = walkShortcut({...guest,quests,route,move:paused});
  assert.equal(back.kind,'return');
  assert.match(back.label,/일시정지/);
  for (const state of ['LOCKED','COMPLETED','CLAIMED','EXPIRED']) {
    assert.equal(walkShortcut({...guest,quests:{...quests,quests:[{...quests.quests[0],state}]}}),null);
  }
  assert.equal(walkShortcut({...guest,route:{...route,status:'ARRIVED'}}),null);
  assert.equal(walkShortcut({...guest,route:{...route,destination:{...destination,mapSourceId:'other'}}}),null);
});

test('Movement controls never combine different destination IDs or start walking on a missing route', () => {
  assert.equal(walkAction(route,{},true),'start');
  assert.equal(walkAction(route,moving,false),'pause');
  assert.equal(walkAction(route,paused,true),'resume');
  assert.equal(walkAction({...route,status:'PAUSED',pauseReason:'ROUTE_UNAVAILABLE'},paused,true),'retry');
  for(const move of [moving,paused])assert.equal(walkAction(route,{...move,destinationId:'other'},true),'');
  for(const patch of [{active:false},{status:'ARRIVED'},{nextWaypoint:null},{currentSpaceId:'room'},{status:'PAUSED'}])
    assert.equal(walkAction({...route,...patch},paused,true),'');
  assert.equal(walkAction(route,paused,false),'');
  assert.equal(walkAction(route,{},false),'');
});

test('The walk preview survives the hub and turns off in classic without forwarding unrelated parameters', () => {
  const a = {href:'https://example.org/campus/?lobby=1'};
  const doc = {documentElement:{dataset:{campusDefault:'phone'}},location:{search:'?campusWalk=1&other=1'},
    getElementById:()=>null,querySelectorAll:()=>[a]};
  updateCampusEntry(doc,'phone');
  assert.equal(a.href,'/campus/?lobby=1&campusUi=phone&campusWalk=1');
  doc.getElementById = ()=>({});
  updateCampusEntry(doc,'classic');
  assert.equal(a.href,'/?campusUi=classic&campusWalk=1');
  assert.equal(doc.documentElement.dataset.campusWalk,undefined);
  updateCampusEntry(doc,'phone');
  assert.equal(doc.documentElement.dataset.campusWalk,'1');
  assert.equal(a.href,'/?campusWalk=1');
});

const today = {rewardDate:'2026-12-26',month:'2026-12',claimedToday:false,attendedDays:0,
  attendedDates:[],dailyCoin:10,nextMilestone:{days:3,bonusCoin:30},
  milestones:[3,7,14,21].map(days=>({days,bonusCoin:30,claimed:false}))};

// The live transport is an overlay, so stage its imports exactly as the Pages build does.
async function publicClient(t) {
  const dir = await mkdtemp(join(tmpdir(),'campus-walk-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file = 'src/attendance/attendance-client.js';
  for (const name of [file,'src/activity/session-id.js','npc-factory/quest-reward-shape.mjs']) {
    const source = (name === file ? 'release/cloudflare-live/overrides/' : '') + name;
    await mkdir(dirname(join(dir,name)),{recursive:true});
    await copyFile(new URL('../'+source,import.meta.url),join(dir,name));
  }
  return (await import(pathToFileURL(join(dir,file)))).createAttendanceClient;
}

test('Pages attendance distinguishes missing session, 401, member only, connection failure and a valid guest', async t => {
  const create = await publicClient(t);
  const calls = [];
  let answer;
  const client = create({getSessionId:()=> 'guest',fetcher:async (url, options)=>{
    calls.push([url,options.method || 'GET']);
    return answer();
  }});
  assert.match(attendanceReadNotice(client).text,/접속 정보가 없/);
  answer=()=>Response.json({error:'AUTH_REQUIRED'},{status:401});
  await client.setAccount('guest');
  assert.equal(attendanceReadNotice(client).action,'접속 다시 확인');
  answer=()=>Response.json({error:'PERMANENT_ACCOUNT_REQUIRED'},{status:403});
  await client.refresh();
  assert.match(attendanceReadNotice(client).text,/회원 전용/);
  assert.equal(attendanceReadNotice(client).action,undefined);
  answer=()=>{throw Error('offline')};
  await client.refresh();
  assert.equal(attendanceReadNotice(client).action,'다시 조회');
  answer=()=>Response.json(today);
  await client.refresh();
  assert.equal(client.state,'READY');
  assert.equal(client.readIssue,null);
  assert.deepEqual(calls,Array(4).fill(['/api/world-attendance','GET']));
});

test('A stale read cannot overwrite the next account, including its error state', async () => {
  let done;
  let response = new Promise(resolve=>{done=resolve});
  const client = createAttendanceClient({getClient:()=>({rpc:()=>response})});
  const first = client.setAccount('one');
  response = Promise.resolve({data:today});
  await client.setAccount('two');
  done({error:{message:'PERMANENT_ACCOUNT_REQUIRED'}});
  await first;
  assert.equal(client.readIssue,null);
  assert.equal(client.state,'READY');
  assert.equal(client.accountId,'two');
});

test('UI 24 on public pages allows an explicit 0 and restores the active mode after classic', () => {
  for (const [setting, requested, active] of [
    [undefined,null,false], [undefined,'1',true], [undefined,'0',false],
    ['1',null,true], ['1','1',true], ['1','0',false], ['1','invalid',true]
  ]) {
    assert.equal(campusWalkEnabled(requested,setting),active);
    const dataset = { campusDefault:'phone', campusWalkDefault:setting };
    const back = {};
    const doc = {documentElement:{dataset}, location:{search:requested === null ? '' : '?campusWalk='+requested},
      getElementById:()=>({}), querySelectorAll:()=>[back]};
    for (const mode of ['phone','classic','hud','phone']) {
      updateCampusEntry(doc,mode);
      assert.equal(dataset.campusWalk,active && mode !== 'classic' ? '1' : undefined);
      const args = new URL(back.href,'https://example.org').searchParams;
      assert.equal(args.get('campusUi') ?? 'phone',mode);
      assert.equal(args.get('campusWalk'),requested === 'invalid' ? null : requested);
    }
  }
});

test('UI 15 fallback survives a guest hub visit without leaking other parameters', () => {
  const anchors = [{href:'https://example.org/campus/'},{href:'https://example.org/campus/?lobby=1'}];
  const dataset = {campusDefault:'phone',campusWalkDefault:'1'};
  const doc = {documentElement:{dataset},location:{search:'?campusWalk=0&unrelated=1'},
    getElementById:()=>null,querySelectorAll:()=>anchors};
  updateCampusEntry(doc,'phone');
  assert.equal(dataset.campusWalk,undefined);
  assert.deepEqual(anchors.map(a=>a.href),['/campus/?campusWalk=0','/campus/?lobby=1&campusWalk=0']);
});

test('Only public templates enable the walk by default and the hub pins the current mode module',async () => {
  const read = file=>readFile(new URL('../'+file,import.meta.url),'utf8');
  const release = 'release/cloudflare-live/';
  const hub = await read(release+'overrides/index.html');
  assert.match(hub, /<html [^>]*data-campus-walk-default="1"/);
  assert.match(await read(release+'campus.patch'), /^\+<html [^>]*data-campus-walk-default="1"/m);
  for (const file of ['index.html','campus/index.html']) {
    assert.doesNotMatch(await read(file),/<html [^>]*data-campus-walk-default=/);
  }
  const map = JSON.parse(hub.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  const { files } = JSON.parse(await read(release+'reference.json'));
  const name = 'src/ui/campus-mode.js';
  assert.equal(map.imports['/'+name],'/'+name+'?v='+files[name].slice(0,12));
});

test('UI 33 defaults follow the public walk setting and respect each fallback', () => {
  const read = (query, setting) => campusWalkSettings(new URLSearchParams(query), setting);
  const on = {walk:true, explore:true, find:true, journal:true};
  const off = {walk:false, explore:false, find:false, journal:false};
  assert.deepEqual(read('', '1'), on);
  assert.deepEqual(read('campusFind=bad', '1'), on);
  assert.deepEqual(read(''), off);
  assert.deepEqual(read('campusWalk=1'), {...off, walk:true});
  assert.deepEqual(read('campusWalk=1&campusFind=1'), {...off, walk:true, find:true});
  assert.deepEqual(read('campusWalk=0&campusExplore=1&campusFind=1&campusJournal=1', '1'), off);
  for (let mask = 0; mask < 8; mask++) {
    const query = new URLSearchParams();
    const expected = {...on};
    for (const [i, name] of ['Explore','Find','Journal'].entries()) {
      if (mask & (1 << i)) {
        query.set('campus'+name,'0');
        expected[name.toLowerCase()] = false;
      }
    }
    assert.deepEqual(read(query, '1'), expected);
  }
});

test('UI 24 and individual overrides survive a hub round trip without unrelated parameters', () => {
  for (const [query, expected] of [
    ['campusExplore=0&campusFind=0&campusJournal=0','campusExplore=0&campusFind=0&campusJournal=0'],
    ['campusExplore=bad&campusFind=0&campusJournal=1','campusFind=0&campusJournal=1']
  ]) {
    const dataset = {campusDefault:'phone',campusWalkDefault:'1'};
    const home = {}, play = {href:'https://example.org/campus/?lobby=1'};
    const doc = {documentElement:{dataset},location:{search:'?'+query+'&other=1'},
      getElementById:()=>({}),querySelectorAll:()=>[home]};
    updateCampusEntry(doc,'phone');
    assert.equal(home.href,'/?'+expected);
    updateCampusEntry({...doc, location:new URL(home.href,'https://example.org'),
      getElementById:()=>null,querySelectorAll:()=>[play]},'phone');
    assert.equal(play.href,'/campus/?lobby=1&'+expected);
  }
});

test('walk HUD accepts mouse-only clicks without reviving a cancelled or changed destination',async()=>{
  const {createFakeDocument}=await import('./support/fake-dom.mjs');
  const doc=createFakeDocument(), root=doc.createElement('div');
  doc.documentElement={dataset:{campusWalk:'1'}};
  let button, goal=route, starts=0;
  root.before=el=>{button=el;};
  root.toggleAttribute=()=>{};
  doc.getElementById=()=>root;
  const hud=createWalkHud({doc,navigation:{getSnapshot:()=>goal},autoMove:{snapshot:()=>({})},
    canMove:()=>true,canAct:()=>true,start:()=>starts++});
  hud.sync();
  const activate=()=>{
    button.dispatch('mousedown',{button:0});
    button.dispatch('mouseup');
    button.dispatch('click',{detail:1});
  };
  activate();
  assert.equal(starts,1);
  button.dispatch('pointerdown');
  button.dispatch('pointercancel');
  activate();
  button.dispatch('pointerdown');
  goal={...route,destination:{...destination,id:'poi:poi.inkyung-pond'}};
  hud.sync();
  activate();
  assert.equal(starts,1);
  button.dispatch('pointerdown'); activate();
  button.click();
  assert.equal(starts,3);
});

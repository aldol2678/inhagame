import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeDocument } from './support/fake-dom.mjs';
import { arrivalPlace, createCampusStops, bindWalkFocus, returnGuard } from '../src/ui/campus-stops.js';
import { roomCue } from '../src/ui/campus-exit.js';
import { createPhoneShell } from '../src/phone/phone-shell.js';
import { createInputFocusManager, INPUT_FOCUS_POLICY as policy } from '../src/input/input-focus-manager.js';
import { createChatPanel } from '../src/online/chat-panel.js';
import { JEONGSEOK_ROOMS, JEONGSEOK_LOBBY_ROOM_ID as lobby } from '../src/jeongseok/interior-rooms.js';
import { gateHeading, gateContextAction } from '../src/jeongseok/gate-panel.js';
import { createContextActionController } from '../src/context-action.js';

const hall='poi.main-hall', lake='poi.inkyung-pond';
const route = (poiId=hall) => ({
  status:'ARRIVED',active:true,currentSpaceId:'campus',directDistance:1,
  destination:{id:'poi:'+poiId,poiId,mapSourceId:'campus',approach:{x:0,z:0},arrivalRadius:2}
});
test('Only a confirmed registered campus POI arrival gets a postcard',()=>{
  assert.equal(arrivalPlace(route()).next,lake);
  assert.equal(arrivalPlace(route(lake)).next,null);
  assert.equal(arrivalPlace(route('poi.main-gate')),null);
  for (const patch of [{active:false},{status:'GUIDING'},{status:'PAUSED'},{currentSpaceId:lobby},
    {destination:{...route().destination,id:'map:point'}},{directDistance:3},{directDistance:NaN}]) {
    assert.equal(arrivalPlace({...route(),...patch}),null);
  }
});

function fixture(){
  const doc=createFakeDocument(), inputFocus=createInputFocusManager();
  doc.body=doc.createElement('body');
  doc.defaultView=new EventTarget();
  const add=doc.createElement;
  doc.createElement=tag=>{
    const el=add(tag);
    el.showModal=()=>{el.open=true;};
    el.close=()=>{el.open=false;};
    el.remove=()=>{el.parent.children=el.parent.children.filter(x=>x!==el);};
    return el;
  };
  const state={finishes:0,now:0,account:'a',space:'campus',x:0,primary:false,enabled:true};
  const actions=[];
  let notify;
  const navigation={destination:null,onChange(fn){notify=fn;return ()=>{notify=null;};},
    clearDestination(reason){actions.push(reason);this.destination=null;notify({destination:null},reason);}};
  const stops=createCampusStops({
    onLakeFinish:()=>state.finishes++,
    doc,inputFocus,navigation,space:()=>state.space,enabled:()=>state.enabled,clock:()=>state.now,
    busy:()=>false,primary:()=>state.primary,account:()=>state.account,position:()=>({x:state.x,z:0}),
    findTarget:id=>({id}),guide:dest=>{actions.push(dest.id);return true;},
    camera:()=>{actions.push('camera');return true;},warn:message=>assert.fail(message)
  });
  const fire=(r,event='arrived')=>{navigation.destination=r.destination;notify(r,event);};
  const cue=doc.body.children[0];
  return {doc,inputFocus,state,actions,fire,cue,stops,
    open(){cue.children[0].click();return doc.body.children[1];}};
}

test('A nearby player is not an arrival. Priority actions go first and the cue is offered once',()=>{
  const f=fixture(), r=route();
  f.fire(r,'destination');f.stops.sync();assert.ok(f.cue.hidden);
  f.state.primary=true;f.fire(r);assert.ok(f.cue.hidden);
  f.state.now=2100;f.stops.sync();assert.ok(!f.cue.hidden);
  assert.equal(f.doc.body.children.length,1);
  f.cue.children[1].click();f.fire(r);assert.ok(f.cue.hidden);
  f.state.primary=false;f.fire(route());assert.ok(!f.cue.hidden);
  f.state.now=23000;f.stops.sync();assert.ok(f.cue.hidden);
  assert.deepEqual(f.actions,[]);
});
test('Normal guidance timeout preserves the card. A tap starts new guidance only',()=>{
  const f=fixture();f.fire(route());f.fire({destination:null},'arrived-dismiss');
  const dialog=f.open();
  assert.equal(f.inputFocus.can('MOVE'),false);
  assert.equal(dialog.open,true);
  dialog.children[1].children[3].children[1].click();
  assert.deepEqual(f.actions,[lake]);assert.ok(f.inputFocus.can('MOVE'));assert.ok(f.cue.hidden);
});
test('Dismissal, account, location, destination and focus changes discard a stale postcard',()=>{
  for(const change of [f=>{f.state.account='b';}, f=>{f.state.x=20;}, f=>{f.state.space=lobby;},
      f=>{f.state.enabled=false;},f=>f.fire(route(lake),'destination'),
      f=>f.inputFocus.claim('other',policy.SYSTEM_LOCK),(_,d)=>d.dispatch('cancel')]){
    const f=fixture();f.fire(route());const d=f.open();
    change(f,d);f.stops.sync();assert.ok(!d.open);
    d.children[1].children[3].children[0].click();
    assert.deepEqual(f.actions,[]);assert.ok(f.cue.hidden);
  }
});
test('Taking a photo only opens the camera and the last postcard only ends its own route',()=>{
  for(const [index,expected] of [[0,'camera'],[1,'walk-finish']]){
    const f=fixture();f.fire(route(lake));const d=f.open();
    d.children[1].children[3].children[index].click();
    assert.deepEqual(f.actions,[expected]);assert.ok(f.inputFocus.can('WORLD_ACTION'));
  }
});
test('Only explicit lake completion, including after banner expiry, offers the next trip once',()=>{
  for (const reason of ['finish','arrived-dismiss','photo','leave','account','reroute','cancel','hall']) {
    const f=fixture();
    f.fire(route(reason==='hall'?hall:lake));
    const d=f.open();
    assert.equal(f.state.finishes,0);
    if (reason==='arrived-dismiss') f.fire({destination:null},'arrived-dismiss');
    if (reason==='leave') f.state.x=30;
    if (reason==='account') f.state.account='b';
    if (reason==='reroute') f.fire(route(hall),'destination');
    if (reason==='cancel') d.dispatch('cancel');
    const action=d.children[1].children[3].children[reason==='photo'?0:1];
    action.click(); action.click();
    assert.equal(f.state.finishes,Number(['finish','arrived-dismiss'].includes(reason)),reason);
  }
});
test('Every configured Jeongseok space identifies its floor, straight-line exit and arrival',()=>{
  const spaces=Object.values(JEONGSEOK_ROOMS);
  assert.ok(spaces.length>=11);
  for(const room of spaces){
    const exit=room.exit.position;
    const location=roomCue(room.id,{x:exit.x+10,z:exit.z},0,null,{allowsProtectedRoom:()=>true});
    assert.ok(location.includes(room.id===lobby?'공개 로비':room.label));
    assert.ok(location.includes(room.id===lobby?'직선 · 캠퍼스 출구':'직선 · 1층 로비'));
    assert.ok(roomCue(room.id,exit,0).endsWith('도착'));
    if(room.id!==lobby)assert.match(roomCue(room.id,exit,0,null,{allowsProtectedRoom:()=>false}),/재확인/);
  }
  const door={id:'jeongseok-door'};
  assert.match(roomCue(null,{},0,door,{allowsLobby:()=>true}),/공개 로비 입장 가능/);
  assert.equal(roomCue(null,{},0,door,{allowsLobby:()=>false}),null);
});
test('Reader headings distinguish pass states. A held tag cannot turn into an entry tap',()=>{
  for(const [state,match] of [['CHECKING',/확인 중/],['NEEDS_PASS',/방문증 필요/],['UNKNOWN',/재확인/],
    ['READY_TO_ENTER',/입장 가능/],['EXPIRED',/만료/],['AUTH_REQUIRED',/로그인/],['IDLE',/공개 로비/]]){
    assert.match(gateHeading({state,busy:state==='CHECKING'}),match);
  }
  const doc=createFakeDocument(), button=doc.createElement('button');
  doc.body={dataset:{campusUi:'phone'}};button.ownerDocument=doc;
  button.removeAttribute=k=>{delete button.attributes[k];};
  const ctx=createContextActionController({button,shortcut:'F'});
  let hits=0;
  const set=state=>{ctx.set('gate',gateContextAction({state},{distance:1,trigger:()=>++hits}));ctx.refresh();};
  set('IDLE');button.dispatch('pointerdown');set('READY_TO_ENTER');button.dispatch('click',{detail:1});
  assert.equal(hits,0);
  button.dispatch('pointerdown');button.dispatch('click',{detail:1});assert.equal(hits,1);
});
test('Photo, chat and dialogue release the camera and pause movement without auto-resume',()=>{
  for(const owner of ['chat','npc-dialogue','inkyung-daily-dialogue','photo-mode']){
    let covered=false,count=0;
    const inputFocus=createInputFocusManager();
    const doc={documentElement:{toggleAttribute:(name,on)=>{covered=on;}}};
    const off=bindWalkFocus({doc,inputFocus,enabled:()=>true,pause:()=>count++});
    const token=inputFocus.claim(owner,owner==='chat'?policy.CHAT:policy.BLOCKING_UI);
    assert.ok(covered);assert.ok(!inputFocus.can('CAMERA'));assert.ok(!inputFocus.can('MOVE'));
    inputFocus.release(token);assert.ok(!covered);assert.equal(count,1);off();
  }
});
test('Phone camera returns home only for the original route, account, space and mode',()=>{
  for(const key of ['unchanged','account','space','enabled','destination']){
    const s={account:'one',space:'campus',enabled:true,destination:route().destination};
    const shell=createPhoneShell({inputFocus:createInputFocusManager(),registry:[],
      guardCamera:()=>returnGuard({navigation:s,enabled:()=>s.enabled,account:()=>s.account,space:()=>s.space})});
    shell.open();shell.camera({open(){shell.cameraChanged({active:true,origin:'PHONE'});return true;}});
    if(key!=='unchanged')s[key]=key==='destination'?route().destination:null;
    shell.cameraChanged({active:false,origin:'PHONE',reason:'escape'});
    assert.equal(shell.state,key==='unchanged'?'HOME':'CLOSED');shell.destroy();
  }
});
test('Korean composition cannot submit chat or propagate Escape to the world',()=>{
  const doc=createFakeDocument();doc.documentElement={dataset:{campusWalk:'1'}};
  const el=doc.createElement, form=el('form'), input=el('input');form.append(input);
  let count=0;
  const panel=createChatPanel({doc,form,input,toggle:el('button'),feedList:el('ol'),hint:el('p'),
    getChat:()=>({signedIn:true,submit:()=>{count++;return {result:'sent'};}})});
  panel.setOpen(true);input.value='인하';input.dispatch('compositionstart');
  input.dispatch('keydown',{code:'Enter',key:'Enter'});form.dispatch('submit');
  assert.equal(count,0);assert.ok(panel.open);input.dispatch('compositionend');
  assert.ok(input.dispatch('keydown',{code:'Escape'}).stopped);assert.ok(!panel.open);
  assert.equal(count,0);
});

test('arrival accepts mouse-only activation and rejects a cancelled or replaced pointer press',()=>{
  for (const change of ['none','cancel','replace']) {
    const f=fixture();
    f.fire(route());
    const reveal=f.cue.children[0];
    if (change!=='none') {
      reveal.dispatch('pointerdown');
      if (change==='replace') f.fire(route(lake));
      else reveal.dispatch('pointercancel');
    }
    reveal.dispatch('mousedown',{button:0});
    reveal.dispatch('mouseup');
    reveal.dispatch('click',{detail:1});
    assert.equal(f.doc.body.children.length,change==='none'?2:1);
  }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorldRoomSessionBindings} from '../src/rooms/world-room-session-bindings.js';
import {diffRoomVisitors} from '../src/rooms/room-knock.js';
function fixture() {
  const calls=[];let running=false;
  const rooms={currentSpace:'ROOM_PERSONAL_BASIC',exit:o=>calls.push(['exit',o])};
  const current={active:false,roomId:null};
  let session={status:()=>{calls.push(['status']);return current;},stop:()=>calls.push(['stop']),enter:o=>calls.push(['enter',o])};
  let furniture={reset:()=>calls.push(['resetFurniture']),bind:id=>calls.push(['bind',id])};
  let cooking={reset:()=>calls.push(['resetCooking']),update:()=>calls.push(['updateCooking'])};
  const zoneEl={set textContent(v){calls.push(['zone',v]);}};
  const d={rooms:()=>rooms,roomSession:()=>session,roomFurniture:()=>furniture,cookingFeature:()=>cooking,
    roomHud:{update:s=>calls.push(['hud',s])},ownerKnocks:{get running(){return running},start(){calls.push(['start']);running=true;},stop(){calls.push(['stopKnocks']);running=false;}},
    knockPrompt:{clear:()=>calls.push(['clear']),prune:()=>calls.push(['prune'])},zoneEl,diffRoomVisitors,
    showWorldStatus:m=>calls.push(['notice',m]),announceFurnitureCompatibility:()=>calls.push(['compat'])};
  return {calls,rooms,current,d,bindings:createWorldRoomSessionBindings(d),replaceSession:s=>session=s};
}
const snapshot=(overrides={})=>({active:true,phase:'READY',roomId:'room',role:'owner',count:1,participants:[],...overrides});
const guest={local:false,role:'visitor',userId:'guest',displayName:'친구 A'};
test('owner baseline starts polling, then visitor arrival/departure notices without baseline replay',()=>{
  const f=fixture();const initial=snapshot();f.bindings.onSessionChange(initial);
  assert.deepEqual(f.calls,[['hud',initial],['start'],['prune'],['zone','🏠 제1생활관 · 내 방 · 1명']]);
  f.calls.length=0;const arrived=snapshot({participants:[guest],count:2});f.bindings.onSessionChange(arrived);
  assert.deepEqual(f.calls,[['hud',arrived],['notice','친구 A님이 놀러 왔어요 👋'],['prune'],['zone','🏠 제1생활관 · 내 방 · 2명']]);
  f.calls.length=0;f.bindings.onSessionChange(initial);assert.deepEqual(f.calls[1],['notice','친구 A님이 돌아갔어요']);
});
test('degradation retains last ready snapshot; idle stops watcher and resets visitor baseline',()=>{
  const f=fixture();f.bindings.onSessionChange(snapshot({participants:[guest]}));f.calls.length=0;
  f.bindings.onSessionChange(snapshot({phase:'DEGRADED'}));assert.deepEqual(f.calls.map(c=>c[0]),['hud','prune','zone']);
  f.calls.length=0;f.bindings.onSessionChange(snapshot({active:false,phase:'IDLE',roomId:null,role:null,count:0}));
  assert.deepEqual(f.calls.map(c=>c[0]),['hud','stopKnocks','clear']);
  f.calls.length=0;f.bindings.onSessionChange(snapshot({participants:[guest]}));assert.ok(!f.calls.some(c=>c[0]==='notice'));
});
test('room exit resets cooking, session and furniture in original sequence',()=>{
  const f=fixture();f.bindings.onRoomChange({roomId:'ROOM_DORM1_LOBBY'});assert.deepEqual(f.calls,[['resetCooking'],['stop'],['resetFurniture']]);
});
test('enter uses original ID for access, lower-case for furniture binding, and no duplicate active session',()=>{
  const f=fixture();const status={roomId:'ROOM_PERSONAL_BASIC',metadata:{personalRoomId:'ROOM-ABC',ownerUserId:'owner',visitRole:'visitor',ownerDisplayName:'친구'}};
  f.bindings.onRoomChange(status);
  assert.deepEqual(f.calls,[['compat'],['updateCooking'],['bind','room-abc'],['status'],['enter',{roomId:'ROOM-ABC',ownerUserId:'owner',role:'visitor',ownerDisplayName:'친구'}]]);
  f.calls.length=0;Object.assign(f.current,{active:true,roomId:'room-abc'});f.bindings.onRoomChange(status);
  assert.deepEqual(f.calls,[['compat'],['updateCooking'],['bind','room-abc'],['status']]);
});
test('access loss only forcibly exits from personal room and preserves role-specific reasons',()=>{
  const f=fixture();f.bindings.onAccessLost({role:'visitor',reason:'ROOM_PRIVATE'});
  assert.deepEqual(f.calls,[['exit',{force:true}],['notice','친구가 방을 비공개로 바꿔 생활관 로비로 돌아왔어요.']]);
  f.calls.length=0;f.rooms.currentSpace='campus';f.bindings.onAccessLost({role:'owner',reason:'SIGNED_OUT'});assert.deepEqual(f.calls,[]);
});
test('late session is resolved at callback invocation, never captured during composition',()=>{
  const f=fixture();f.replaceSession({status:()=>({active:false,roomId:null}),stop:()=>f.calls.push(['newStop']),enter:()=>f.calls.push(['newEnter'])});
  f.bindings.onRoomChange({roomId:'campus'});assert.deepEqual(f.calls,[['resetCooking'],['newStop'],['resetFurniture']]);
});

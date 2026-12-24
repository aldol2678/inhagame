import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorldHousingPanelBindings} from '../src/rooms/world-housing-panels.js';
const pairs=['inventoryPanel','shopPanel','wardrobePanel','mobilityBook','dailyQuizPanel','attendancePanel','lifeSkillBookPanel','fishingPanel','questJournal','emoteMenu','chatPanel','guestbookPanel'];
function fixture({space='ROOM_PERSONAL_BASIC',roomId='mine',editing=true,dirty=true,pending=false,guided=true,editorOpen=true,cookingOpen=true,throwPeer=false}={}) {
  const events=[]; const call=(name)=>(...args)=>events.push([name,...args]);
  const state={roomId,editing,dirty,pending};
  const editor={open:editorOpen,guided,forceClose:call('editor.forceClose'),detachGuide:call('editor.detachGuide')};
  const cooking={panel:{open:cookingOpen,close:call('cook.close')},reset:call('cook.reset')};
  const trophy={close:call('trophy.close'),observeFocus:call('trophy.observeFocus')};
  const focus=name=>({acquire:call(name+'.acquire'),release:call(name+'.release')});
  const d={rooms:()=>({currentSpace:space}),roomFurniture:()=>({state:()=>state,refresh:call('refresh')}),furnitureEditor:()=>editor,
    cookingFeature:()=>cooking,trophyDisplayPanel:()=>trophy,trophyDisplay:()=>({reset:call('trophy.reset')}),
    roomPhotoStory:()=>({destroy:call('photo.destroy')}), fullMap:()=>({close:call('map.close')}),smartphone:()=>({close:call('phone.close')}),
    seating:{standUp:call('standUp')},moveOutOfFurniture:call('moveOut'),furnitureInput:focus('furniture'),trophyDisplayInput:focus('trophy'),cookingInput:focus('cook'),playerCard:()=>({close:call('card.close')})};
  for (const p of pairs)d[p]=()=>({setOpen(...args){call(p)(...args);if(p==='inventoryPanel'&&throwPeer)throw Error('peer error');}});
  const b=createWorldHousingPanelBindings(d);
  return {b,d,events,state,editor,cooking,trophy};
}
test('furniture opens by closing cooking and trophy before standing and acquiring focus; exact peer order',()=>{
  const f=fixture();f.b.furniture(true);
  assert.deepEqual(f.events.map(c=>c[0]),['cook.close','trophy.close','standUp','furniture.acquire','inventoryPanel','shopPanel','wardrobePanel','dailyQuizPanel','attendancePanel','lifeSkillBookPanel','fishingPanel','questJournal','emoteMenu','chatPanel','card.close','guestbookPanel']);
  assert.deepEqual(f.events[0],['cook.close',{restoreFocus:false}]);assert.deepEqual(f.events[13],['chatPanel',false,{focus:false}]);
});
test('furniture closes with release then movement and refresh only in bound personal room',()=>{
  for(const [space,roomId,expected] of [['ROOM_PERSONAL_BASIC','mine',['furniture.release','moveOut','refresh']],['campus','mine',['furniture.release','moveOut']],['ROOM_PERSONAL_BASIC',null,['furniture.release','moveOut']]]){
    const f=fixture({space,roomId});f.b.furniture(false);assert.deepEqual(f.events.map(c=>c[0]),expected);
  }
});
test('trophy focus and peers are intentionally small and release only on close',()=>{
  const f=fixture();f.b.trophy(true);f.b.trophy(false);assert.deepEqual(f.events.map(c=>c[0]),['trophy.acquire','emoteMenu','chatPanel','card.close','trophy.release']);
});
test('opening cooking suppresses synchronous observed focus takeover until acquire; later takeover closes it',()=>{
  const f=fixture();f.trophy.close=()=>{f.events.push(['trophy.close']);f.b.observeFocus({topOwners:['room-furniture']});};
  f.b.cooking(true);
  assert.deepEqual(f.events.map(c=>c[0]),['trophy.close','trophy.observeFocus','editor.forceClose','inventoryPanel','shopPanel','wardrobePanel','mobilityBook','dailyQuizPanel','attendancePanel','lifeSkillBookPanel','fishingPanel','questJournal','map.close','phone.close','emoteMenu','chatPanel','card.close','guestbookPanel','cook.acquire']);
  f.events.length=0;f.b.observeFocus({topOwners:['room-cooking']});assert.deepEqual(f.events.map(c=>c[0]),['trophy.observeFocus']);
  f.b.observeFocus({topOwners:['room-cooking','room-trophy-display']});assert.deepEqual(f.events.at(-1),['cook.close',{restoreFocus:false}]);
});
test('cooking throw still clears synchronous reentrancy guard',()=>{
  const f=fixture({throwPeer:true});assert.throws(()=>f.b.cooking(true),/peer error/);f.events.length=0;
  f.b.observeFocus({topOwners:['hud-menu']});assert.deepEqual(f.events.map(c=>c[0]),['trophy.observeFocus','cook.close']);
});
test('BFCache guided draft is detached, nonpersisted exit closes guided editor and destroys photo story',()=>{
  for(const [guided,persisted,expected] of [[true,true,['editor.detachGuide']],[false,true,[]],[true,false,['editor.forceClose','photo.destroy']],[false,false,['photo.destroy']]]){
    const f=fixture({guided});f.b.photoPageHide({persisted});assert.deepEqual(f.events.map(c=>c[0]),expected);
    f.events.length=0;f.b.housingPageHide();assert.deepEqual(f.events.map(c=>c[0]),['cook.reset','trophy.close','trophy.reset']);
  }
});
test('beforeunload warns only while editing with dirty or pending draft',()=>{
  for(const editing of [false,true])for(const dirty of [false,true])for(const pending of [false,true]){
    const f=fixture({editing,dirty,pending});let prevented=false;
    const event={returnValue:'untouched',preventDefault(){prevented=true;}};
    f.b.beforeUnload(event);assert.equal(prevented,editing&&(dirty||pending));assert.equal(event.returnValue,prevented?'':'untouched');
  }
});
test('optional peers and late references resolve only on invocation',()=>{
  const f=fixture();f.d.cookingFeature=()=>null;f.d.trophyDisplayPanel=()=>null;f.d.lifeSkillBookPanel=()=>null;f.d.fishingPanel=()=>null;f.d.questJournal=()=>null;
  f.b.furniture(true);assert.equal(f.events[0][0],'standUp');
  f.d.roomFurniture=()=>({state:()=>({roomId:'late',editing:false,dirty:false,pending:false}),refresh:()=>f.events.push(['new-refresh'])});
  f.b.furniture(false);assert.deepEqual(f.events.at(-1),['new-refresh']);
});

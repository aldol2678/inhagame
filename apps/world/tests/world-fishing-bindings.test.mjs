import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldFishingBindings} from '../src/life/world-fishing-bindings.js';

export function fixture({missingFrame=false,frameEnabled=true,parentEnabled=true,missingParent=false,hidden=false,inside=false,roomBusy=false,realm=null,lobby=false,transition=false,cinematic=false,mounted=false,seated=false,optional=true,throwAt=null}={}) {
  const log=[], handlers={};
  let registeredUpdate;
  const record=(...args)=>{log.push(args);if(args[0]===throwAt)throw Error('fixture failure: '+throwAt);};
  const panel=name=>({setOpen:(...args)=>record(name,...args)});
  const values={
    app:{on:(name,fn)=>{record('on',name);registeredUpdate=fn;handlers.update=fn;},off:(name,fn)=>{record('off',name,fn===registeredUpdate);delete handlers.update;}},
    window:{addEventListener:(name,fn)=>{record('listen',name);handlers[name]=fn;}},
    player:{once:(name,fn)=>{record('once',name);handlers[name]=fn;}},
    document:{hidden},character:{getEquipmentAnchor:name=>{record('anchor',name);return missingFrame?null:{parent:{enabled:frameEnabled,parent:missingParent?null:{enabled:parentEnabled}}};}},
    fishingVisuals:{setSuppressed:v=>record('suppressed',v),update:()=>record('update'),destroy:()=>record('destroy'),setOpen:v=>record('visualOpen',v)},
    fishingInput:{acquire:()=>record('acquire'),release:()=>record('release')},
    rooms:{get insideRoom(){record('room.inside');return inside;},status(){record('room.status');return {busy:roomBusy};}},
    biryongRealm:realm,lobbyWorld:{active:lobby},lobbyTransition:{active:transition},cinematic:{active:cinematic},controller:{mounted},seats:{isSeated:seated},
    lifeSkillBook:{refresh:r=>record('book',r)},inventory:{refresh:r=>record('inventory.readback',r)},
    lifeSkillBookPanel:optional?panel('book.panel'):null,attendancePanel:panel('attendance'),questJournal:optional?panel('quest'):null,dailyQuizPanel:panel('quiz'),
    shopPanel:panel('shop'),inventoryPanel:panel('inventory'),mobilityBook:panel('mobility'),wardrobePanel:panel('wardrobe'),emoteMenu:panel('emote'),
    chatPanel:panel('chat'),playerCard:{close:()=>record('card')},guestbookPanel:panel('guestbook')
  };
  const deps={...values};
  for(const k of ['rooms','biryongRealm','lifeSkillBookPanel','attendancePanel','questJournal','dailyQuizPanel','shopPanel','inventoryPanel','mobilityBook','wardrobePanel','emoteMenu','chatPanel','playerCard','guestbookPanel'])deps[k]=()=>values[k];
  return {values,deps,handlers,log,bind:()=>createWorldFishingBindings(deps)};
}
const registration=[['on','update'],['listen','pagehide'],['listen','pageshow'],['once','destroy']];
test('registers one legacy handler of each type, no rendering during setup',()=>{
 const f=fixture();f.bind();assert.deepEqual(f.log,registration);
});
test('every suppression condition is respected and render still updates',()=>{
 for(const [options,suppressed] of [[{},false],[{missingFrame:true},true],[{missingParent:true},true],[{frameEnabled:false},true],[{parentEnabled:false},true],[{hidden:true},true],[{inside:true},true],[{roomBusy:true},true],[{realm:{inCampus:false}},true],[{realm:{inCampus:true,busy:true}},true],[{lobby:true},true],[{transition:true},true],[{cinematic:true},true],[{mounted:true},true],[{seated:true},true]]){
  const f=fixture(options);f.bind();f.handlers.update();assert.deepEqual(f.log.slice(-2),[['suppressed',suppressed],['update']]);
 }
});
test('BFCache hide and show keep update handler, restore suppression',()=>{
 const f=fixture();f.bind();f.handlers.pagehide({persisted:true});f.handlers.update();f.handlers.pageshow({persisted:true});
 assert.deepEqual(f.log.slice(4),[['suppressed',true],['anchor','ACCESSORY'],['suppressed',true],['update'],['anchor','ACCESSORY'],['room.inside'],['room.status'],['suppressed',false],['update']]);
 assert.ok(f.handlers.update);
});
test('non-persisted hide and player destroy remove same update callback before destroy',()=>{
 for(const mode of ['page','player']){
  const f=fixture();f.bind();if(mode==='page')f.handlers.pagehide({persisted:false});else f.handlers.destroy();
  assert.deepEqual(f.log.slice(4),[...(mode==='page'?[['suppressed',true]]:[]),['off','update',true],['destroy']]);
  assert.equal(f.handlers.update,undefined);f.handlers.pageshow({persisted:false});assert.deepEqual(f.log.at(-1),['destroy']);
 }
});
test('modal sequence uses renderer first, acquires focus before closing peers, releases after close',()=>{
 const f=fixture();const b=f.bind();b.onOpenChange(true);b.onOpenChange(false);
 assert.deepEqual(f.log.slice(4),[['visualOpen',true],['acquire'],['book.panel',false],['attendance',false],['quest',false],['quiz',false],['shop',false],['inventory',false],['mobility',false],['wardrobe',false],['emote',false],['chat',false,{focus:false}],['card'],['guestbook',false],['visualOpen',false],['release']]);
});
test('settled only rereads book then inventory; peers resolved lazily and exceptions stop the sequence',()=>{
 const f=fixture({optional:false});const b=f.bind();f.values.questJournal={setOpen:open=>f.log.push(['lateQuest',open])};
 b.onOpenChange(true);b.onSettled();assert.ok(f.log.some(e=>e[0]==='lateQuest'));assert.deepEqual(f.log.slice(-2),[['book','fishing'],['inventory.readback','fishing']]);
 const g=fixture({throwAt:'book'});const c=g.bind();assert.throws(()=>c.onSettled(),/fixture failure/);assert.deepEqual(g.log.slice(4),[['book','fishing']]);
});

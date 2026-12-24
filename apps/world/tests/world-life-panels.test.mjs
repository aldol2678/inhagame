import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldLifePanelBindings} from '../src/life/world-life-panels.js';

export function fixture({hosted=false,optional=true,button=true,throwAt=null,nested=false}={}) {
  const log=[], record=(...args)=>{log.push(args);if(args[0]===throwAt)throw Error('fixture failure');};
  const close=(name)=>({setOpen:(...args)=>{record(name,...args);if(nested&&args[0]===false&&['quiz','attendance','life'].includes(name))invoke(name,false);}});
  const focus=(name)=>({acquire:()=>record('acquire',name),release:()=>record('release',name)});
  const node=button?{setAttribute:(...args)=>record('button',...args)}:null;
  const values={
    document:{getElementById:id=>{record('element',id);return hosted===null?null:{dataset:{phoneHosted:hosted===true?'true':String(hosted)}};}},
    lobbyDailyLoop:{setPanelOpen:(...args)=>record('daily',...args)},
    dailyQuizInput:focus('quiz'),attendanceInput:focus('attendance'),lifeSkillBookInput:focus('life'),
    questJournal:optional?close('quest'):null,attendancePanel:close('attendance'),dailyQuizPanel:close('quiz'),
    lifeSkillBookPanel:optional?close('life'):null,fishingPanel:optional?close('fishing'):null,
    shopPanel:close('shop'),inventoryPanel:close('inventory'),mobilityBook:close('mobility'),wardrobePanel:close('wardrobe'),
    emoteMenu:close('emote'),chatPanel:close('chat'),playerCard:{close:()=>record('card')},guestbookPanel:close('guestbook'),
    smartphone:optional?{dailyPanelClosed:id=>record('phone',id)}:null,
    dailyQuizButton:node,attendanceButton:node,lifeSkillBookButton:node
  };
  const deps={...values};
  for(const k of ['lobbyDailyLoop','questJournal','attendancePanel','dailyQuizPanel','lifeSkillBookPanel','fishingPanel','shopPanel','inventoryPanel','mobilityBook','wardrobePanel','emoteMenu','chatPanel','playerCard','guestbookPanel','smartphone'])deps[k]=()=>values[k];
  const bindings=createWorldLifePanelBindings(deps);
  let invoke=(name,open)=>bindings[name==='life'?'lifeSkillBook':name](node,open);
  return {log,values,deps,invoke:(...args)=>invoke(...args),setInvoke:f=>{invoke=f;}};
}
const common=[['shop',false],['inventory',false],['mobility',false],['wardrobe',false],['emote',false],['chat',false,{focus:false}],['card'],['guestbook',false]];
test('quiz opens in legacy order and hosted phone owns focus',()=>{
  for(const hosted of [true,false,null,'false']){
    const f=fixture({hosted});f.invoke('quiz',true);
    assert.deepEqual(f.log,[['button','aria-expanded','true'],['daily','quiz',true],['element','daily-quiz-panel'],...(hosted===true?[]:[['acquire','quiz']]),['quest',false],['attendance',false],['life',false],['fishing',false],...common]);
  }
});
test('attendance opens in distinct legacy order; absent optional panels are safe',()=>{
  const f=fixture({optional:false});f.invoke('attendance',true);
  assert.deepEqual(f.log,[['button','aria-expanded','true'],['daily','attendance',true],['element','attendance-panel'],['acquire','attendance'],['quiz',false],...common]);
  const g=fixture({hosted:true});g.invoke('attendance',true);
  assert.deepEqual(g.log,[['button','aria-expanded','true'],['daily','attendance',true],['element','attendance-panel'],['life',false],['fishing',false],['quest',false],['quiz',false],...common]);
});
test('life book acquires its own focus, no smartphone or lobby event',()=>{
  const f=fixture();f.invoke('life',true);
  assert.deepEqual(f.log,[['button','aria-expanded','true'],['acquire','life'],['fishing',false],['attendance',false],['quest',false],['quiz',false],...common]);
});
test('close releases before phone callback; missing elements and phone safe',()=>{
  for(const [name,id] of [['quiz','daily-quiz'],['attendance','attendance'],['life',null]]){
    const f=fixture();f.invoke(name,false);
    assert.deepEqual(f.log,[['button','aria-expanded','false'],...(id?[['daily',name,false]]:[]),['release',name],...(id?[['phone',id]]:[])]);
    const g=fixture({optional:false,button:false});g.invoke(name,false);
    assert.deepEqual(g.log,[...(id?[['daily',name,false]]:[]),['release',name]]);
  }
});
test('late getters reflect new peer and errors stop coordinated close',()=>{
  const f=fixture({optional:false,throwAt:'shop'});f.values.questJournal={setOpen:open=>f.log.push(['lateQuest',open])};
  assert.throws(()=>f.invoke('quiz',true),/fixture failure/);
  assert.deepEqual(f.log,[['button','aria-expanded','true'],['daily','quiz',true],['element','daily-quiz-panel'],['acquire','quiz'],['lateQuest',false],['attendance',false],['shop',false]]);
});
test('nested peer closes stay synchronous in the original sequence',()=>{
  const f=fixture({nested:true,hosted:true});f.invoke('quiz',true);
  assert.deepEqual(f.log.slice(0,15),[['button','aria-expanded','true'],['daily','quiz',true],['element','daily-quiz-panel'],['quest',false],['attendance',false],['button','aria-expanded','false'],['daily','attendance',false],['release','attendance'],['phone','attendance'],['life',false],['button','aria-expanded','false'],['release','life'],['fishing',false],['shop',false],['inventory',false]]);
});

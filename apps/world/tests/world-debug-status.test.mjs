import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createWorldDebugStatus} from '../src/runtime/world-debug-status.js';
import {legacyExpression} from './fixtures/world-debug-status-legacy.mjs';

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const block=main.slice(main.indexOf('window.__INHAGAME_P0__ = {'),main.indexOf('// Player-facing runtime diagnostics'));
const mapping=block.slice(block.indexOf('getStatus: createWorldDebugStatus('));
const names=[...mapping.matchAll(/get (\w+)\(\) \{ return ([^;]+); \}/g)].map(m=>[m[1],m[2]]);
assert.equal(names.length,125); // frozen independent reader count
const directNames=names.filter(([n])=>n!=='bootRecovery'&&n!=='campusLife').map(([n])=>n);
const guarded=['minimap','fullMap','navigation','online','populationHeartbeat','populationCount','npcTest'];
const optional=['worldLoading','bootRecovery','biryongRealm','worldAudio','navigationHud','guestbookInteraction','roomSession','roomFurniture','biryongStationTransit','biryongVillageNpcs','biryongVillageDialogue','lifeSkillBookPanel','fishingPanel','keyboardHelp','campusLife',...guarded];

function fixture(opts={}){
  const trace=[];
  let epoch=0;
  function methods(name){
    const obj={
      status(){ assert.equal(this,obj);trace.push(name+'.status'); if(opts.throwAt===name)throw Error(name); return { [name]: epoch, shared:name, degraded:name==='lobbyPresenceSummary' && !!opts.presenceDegraded };},
      snapshot(){assert.equal(this,obj);trace.push(name+'.snapshot');return {[name]:epoch,owners:'old',secret:'existing'};},
      health(){assert.equal(this,obj);trace.push(name+'.health');return {degraded:!!opts.questDegraded};},
      read(){assert.equal(this,obj);trace.push(name+'.read');return epoch;},
      getMetrics(){assert.equal(this,obj);trace.push(name+'.getMetrics');return epoch;},
      getStatus(){assert.equal(this,obj);trace.push(name+'.getStatus'); if(opts.throwAt===name)throw Error(name);return {epoch};},
      getSnapshot(){assert.equal(this,obj);trace.push(name+'.getSnapshot');if(opts.throwAt===name)throw Error(name);return opts.navNull?null:{
        status:'GO',destination:opts.navNoDestination?null:{id:'d',title:'destination',mapSourceId:'map',secret:'must not leak'}, routeMode:'walk',routeVersion:epoch,waypointIndex:0,waypointCount:2,remainingDistance:42,guidanceBearing:90,offRoute:false,rerouteCount:0,privateKey:'must not leak'};},
      blockedReason(){assert.equal(this,obj);trace.push(name+'.blockedReason');return null;},
      state(){assert.equal(this,obj);trace.push(name+'.state');return {epoch};},
      getLocalPosition(){assert.equal(this,obj);trace.push(name+'.getLocalPosition');return {toString(){return 'p'+epoch;}};},
      getCurrentPlaceZone(){assert.equal(this,obj);trace.push(name+'.getCurrentPlaceZone');return {id:'z'+epoch};},
      current:{id:'id'+name}, definition:{open:'override',epoch}, open:true,
      state:'ok',worldId:opts.editorDefaults?undefined:'world',entities:opts.editorDefaults?undefined:3,diagnostics:opts.editorDefaults?undefined:['ok'],error:undefined,
      currentSpace:opts.room?'ROOM_PERSONAL_BASIC':'CAMPUS',stats:{epoch},
      active:name.endsWith('Input')?epoch%2===0:{id:name},
      seated:{id:'seat'}, visible:true, nearby:true, available:true, hudState:{epoch}, mounted:false,landing:'ground',
      nickname:'nickname',modelState:'model',assetCanary:{epoch},stage:epoch,
      yaw:90,pitch:30,distance:8,firstPerson:false,zoomLimits:{min:1,max:10},
      CAMPUS:'CAMPUS',inBiryong:!!opts.biryong
    };
    // editor state scalar, room furniture state function
    if(name==='roomFurniture')obj.state=function(){assert.equal(this,obj);trace.push(name+'.state');return {epoch};};
    if(name==='worldLoading'&&opts.missingOptionalMethod)delete obj.status;
    if((name==='npcTest'||name==='campusLife')&&opts.missingOptionalMethod)delete obj.getStatus;
    return obj;
  }
  const readers={};
  for(const [name] of names){
    Object.defineProperty(readers,name,{enumerable:true,get(){
      trace.push('get:'+name);
      if(opts.throwGetter===name)throw new Error(name);
      if(opts.absent&&optional.includes(name))return epoch%2===0?null:undefined;
      if(name==='rendererName')return 'webgl';
      if(name==='editorWorldStatus'&&opts.editorAbsent)return null;
      if(name==='chatFocusClaim')return epoch%2===0?null:0;
      if(name==='mcmEventPreviewMode')return true;
      if(name==='LANDMARKS')return ['x'];
      if(name==='assetCanaryRemoteStateCurrent')return 'state'+epoch;
      if(name==='getBiryongRealmPlaceZone')return function(position){assert.equal(this,undefined);trace.push(name);return {id:'b'+position.toString()};};
      if(name==='spawnProgressContext')return function(){assert.equal(this,undefined);trace.push(name);return {epoch};};
      return methods(name);
    }});
  }
  // Actual main lexical identifier reads in a VM (not the implementation).
  const context={};
  for(const n of directNames)Object.defineProperty(context,n,{get:()=>readers[n],configurable:true});
  context.globalThis={get __INHA_WORLD_BOOT_RECOVERY__(){return readers.bootRecovery;}};
  context.window={get __CAMPUS_LIFE_P0A__(){return readers.campusLife;}};
  return {readers,context,trace,next:()=>{epoch++;trace.length=0;}};
}
function normalize(v){
  if(v===undefined)return ['undefined'];
  if(v===null||typeof v!=='object')return ['value',v];
  return [Array.isArray(v)?'array':'object',Array.from(Reflect.ownKeys(v),k=>[String(k),normalize(v[k])])];
}
function call(read){try{return {value:normalize(read())};}catch(error){return {error:[error.name,error.message]};}}
function compare(opts){
  const old=fixture(opts), modern=fixture(opts);
  const baseline=vm.runInNewContext(legacyExpression,old.context);
  const actual=createWorldDebugStatus(modern.readers);
  assert.deepEqual(modern.trace,[],'factory creation cannot read mutable dependencies');
  for(let pass=0;pass<3;pass++){
    assert.deepEqual(call(actual),call(baseline),'all own keys, order and values or thrown error');
    assert.deepEqual(modern.trace,old.trace,'exact read and callback order');
    old.next();modern.next();
  }
}
test('pre-M13 readback parity: projection, late reads, branches and call order',()=>{
  for(const room of [false,true])for(const biryong of [false,true])for(const absent of [false,true])
    for(const presenceDegraded of [false,true])for(const questDegraded of [false,true])
      compare({room,biryong,absent,presenceDegraded,questDegraded});
  for(const opts of [{editorAbsent:true},{editorDefaults:true},{navNull:true},{navNoDestination:true},{missingOptionalMethod:true}])compare(opts);
});
test('pre-M13 error semantics: only original guards swallow failures',()=>{
  for(const name of [...guarded,'graphics','worldAudio','bootRecovery','campusLife','roomSession'])compare({throwAt:name,room:true});
  for(const name of [...guarded,'bootRecovery','campusLife'])compare({throwGetter:name});
});
test('status remains lazy; navigation projection excludes unexposed fields',()=>{
  const f=fixture();const read=createWorldDebugStatus(f.readers);
  const a=read();assert.equal(a.navigation.destinationId,'d');assert.equal(a.navigation.privateKey,undefined);assert.equal(a.navigation.secret,undefined);
  assert.equal(a.personalRoom.active,false);assert.equal('session' in a.personalRoom,false);
  assert.equal(a.inputFocus.owners.chat,false);assert.equal(a.backGateLock.open,'override');
  f.next();const b=read();assert.equal(b.position,'p1');assert.equal(b.inputFocus.owners.chat,true);assert.notEqual(a,b);
});
test('debug factory bound only to existing developer surface and exact getter references',()=>{
  assert.match(block,/getStatus: createWorldDebugStatus\(\{/);
  assert.equal(new Set(names.map(([n])=>n)).size,names.length);
  for(const [n,identifier] of names)assert.equal(identifier,n==='bootRecovery'?'globalThis.__INHA_WORLD_BOOT_RECOVERY__':n==='campusLife'?'window.__CAMPUS_LIFE_P0A__':n);
  assert.equal((main.match(/createWorldDebugStatus\(/g)||[]).length,1);
  assert.match(main,/installWorldPlayerDiagnostics\(\{/);
});

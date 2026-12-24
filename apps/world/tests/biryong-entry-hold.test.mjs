import test from 'node:test';
import assert from 'node:assert/strict';
import {BIRYONG_ENTRY_ENABLED} from '../src/biryong/biryong-entry-policy.js';
import {createBiryongRealmTransition} from '../src/biryong/biryong-realm-transition.js';
import {createBackgateTransitPanel} from '../src/transit/backgate-transit-panel.js';
import {createFakeDocument} from './support/fake-dom.mjs';
import {resumeRecordForEntry,bindResumeEntry,enterResume} from '../src/lobby/lobby-resume.js';
import {createWorldResumeStore,worldResumeStorageKey,validateResumeRecord} from '../src/lobby/world-resume.js';
import {MAIN_GATE_SPAWN} from '../src/campus-spawn.js';
import {createSpawnRegistry,SPAWN_ID} from '../src/lobby/spawn-registry.js';
const raw=Object.freeze({version:2,regionId:'BIRYONG_REALM',x:0,y:1.15,z:75,yawDeg:47,cameraYaw:.8,savedAt:10000,zoneId:'BR_MARKET',displayName:'중앙시장'});
const campus=Object.freeze({version:2,regionId:'CAMPUS',x:0,y:1.15,z:-76,yawDeg:18,cameraYaw:.4,savedAt:20000});
const before=JSON.stringify(raw);
test('default policy closes both travel calls before locks, fade, adapter, and counters',()=>{
 assert.equal(BIRYONG_ENTRY_ENABLED,false);let calls=0;const hit=()=>{calls++;throw Error('must not run')};
 const t=createBiryongRealmTransition({world:{createCheckpoint:hit,leaveCampus:hit,showBiryong:hit},campusReturnAnchor:MAIN_GATE_SPAWN,fade:hit,onBusyChange:hit,onError:hit});
 assert.equal(t.enter(),false);assert.equal(t.resume(raw),false);assert.equal(t.returnToCampus(),false);assert.equal(calls,0);assert.deepEqual(t.status().stats,{enters:0,exits:0});assert.equal(t.inCampus,true);
 const station=createSpawnRegistry().get(SPAWN_ID.BIRYONG_STATION);assert.equal(station.visible,false);assert.equal(station.canStart,false);
});
test('default stop is informational and even synthetic dispatch cannot board',()=>{
 const doc=createFakeDocument(),panel=doc.createElement('section');let boards=0;
 const p=createBackgateTransitPanel({panel,doc,onBoard:()=>{boards++;return true}});p.setOpen(true);const board=panel.children[3].children[2];assert.equal(board.disabled,true);assert.equal(board.textContent,'준비중');board.disabled=false;board.click();assert.equal(boards,0);assert.equal(p.open,true);assert.equal(p.status().boardingEnabled,false);p.destroy();
});
test('valid Biryong fallback verified at real Main Gate; stale invalid never teleports; normal records intact',()=>{
 const projected=resumeRecordForEntry(raw);assert.equal(projected.regionId,'CAMPUS');assert.deepEqual([projected.x,projected.y,projected.z],[MAIN_GATE_SPAWN.x,MAIN_GATE_SPAWN.y,MAIN_GATE_SPAWN.z]);assert.equal(projected.savedAt,raw.savedAt);assert.equal(validateResumeRecord(projected).state,'VALID');assert.match(projected.displayName,/점검/);assert.equal(JSON.stringify(raw),before);
 assert.equal(resumeRecordForEntry({...raw,x:-24,z:58}),null);assert.equal(resumeRecordForEntry({...raw,savedAt:0}),null);
 assert.equal(resumeRecordForEntry(campus),campus);const legacy={...campus,version:1,regionId:undefined};assert.equal(resumeRecordForEntry(legacy),legacy);
});
test('scope isolation and lobby fallback read only for guest and member until regular gameplay save',()=>{
 const storeMap=new Map([[worldResumeStorageKey('guest'),JSON.stringify(raw)],[worldResumeStorageKey('user-a'),JSON.stringify({...raw,savedAt:11000})],[worldResumeStorageKey('user-b'),JSON.stringify(campus)],['quest-progress','unchanged'],['reward-data','unchanged']]);const frozen=[...storeMap];let writes=0;
 const storage={getItem:k=>storeMap.get(k),setItem:(k,v)=>{writes++;storeMap.set(k,v)},removeItem:k=>storeMap.delete(k)};
 const store=createWorldResumeStore({storage});const button={hidden:true,addEventListener(){},removeEventListener(){}};let starts=[];let regionCalls=0;
 const bind=()=>bindResumeEntry({button,resume:store.read(),player:{},orbit:{},lobbyWorld:{active:true},transition:{start(v){starts.push(v);return true}},getRegionTransition:()=>({resume(){regionCalls++;return true}}),requestFullscreen:()=>{}});
 for(const scope of ['guest','user-a']){store.setScope(scope);const b=bind();assert.equal(b.available,true);assert.equal(b.start(),true);assert.equal(starts.at(-1).position.regionId,'CAMPUS');assert.equal(starts.at(-1).position.z,MAIN_GATE_SPAWN.z);b.destroy();assert.equal(b.start(),false)}
 store.setScope('user-b');assert.equal(bind().record.z,campus.z);assert.equal(writes,0);assert.deepEqual([...storeMap],frozen);assert.equal(regionCalls,0);
});
test('direct regional resume rejects invalid and uses same campus transition for valid',()=>{let calls=0;const regionTransition={resume(){throw Error('blocked')}};const transition={start({position}){calls++;assert.equal(position.regionId,'CAMPUS');return true}};const args={player:{},orbit:{},lobbyWorld:{active:true},transition,regionTransition};assert.equal(enterResume({...args,record:raw}),true);assert.equal(enterResume({...args,record:{...raw,z:1e8}}),false);assert.equal(calls,1);});

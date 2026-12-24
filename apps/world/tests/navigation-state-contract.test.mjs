import test from 'node:test';
import assert from 'node:assert/strict';
import {createNavigationState,navigationPauseLabel,NAV_STATUS} from '../src/navigation/navigation-state.js';

const from={x:0,z:0},to={id:"target",title:"목적지",x:100,z:0};
const direct=(a,b)=>Object.freeze({ok:true,mode:"DIRECT",reason:"SHORT",distance:Math.hypot(b.x-a.x,b.z-a.z),points:Object.freeze([a,b])});

test('guidance unavailable is a paused route, retries only after cooldown and keeps its destination',()=>{
 let now=0, calls=0;
 const state=createNavigationState({clock:{now:()=>now},solver:{solve(a,b){calls++;return calls===1?{ok:false,reason:"BLOCKED",points:[]}:direct(a,b);}}});
 const events=[];state.onChange((s,event)=>events.push([s.status,event]));
 assert.equal(state.setDestination(to,{position:from}).pauseReason,'ROUTE_UNAVAILABLE');
 assert.equal(state.getSnapshot().destination.id,'target');
 assert.equal(navigationPauseLabel(state.getSnapshot()),'안전한 경로를 찾지 못했어요');
 now=1499;assert.equal(state.update({position:from}).status,NAV_STATUS.PAUSED);assert.equal(calls,1);
 now=1500;assert.equal(state.update({position:from}).status,NAV_STATUS.GUIDING);assert.equal(calls,2);
 assert.deepEqual(events,[['PAUSED','destination'],['GUIDING','resume']]);
});

test('region-specific unsafe rejoin reroutes before generic grace interval',()=>{
 let calls=0;const state=createNavigationState({solver:{solve(a,b){calls++;return direct(a,b);},segmentSafe(){return false;}}});
 const ev=[];state.onChange((s,event)=>ev.push(event));
 state.setDestination(to,{position:from});
 const s=state.update({position:{x:1,z:0}});
 assert.equal(calls,2);assert.equal(s.rerouteCount,1);assert.equal(ev.at(-1),'reroute');
});

test('snapshots are stable until an event, immutable, and listener failure cannot break the guide',()=>{
 let tick=0;const state=createNavigationState({clock:{now:()=>tick++},solver:{solve:direct}});
 const unsubscribe=state.onChange(()=>{throw new Error('bad listener');});
 const events=[];state.onChange((s,event)=>events.push(event));
 const first=state.setDestination(to,{position:from});
 assert.equal(first,state.getSnapshot());
 assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.destination)&&Object.isFrozen(first.destination.approach)&&Object.isFrozen(first.routePoints)&&first.routePoints.every(Object.isFrozen));
 assert.throws(()=>{first.status='IDLE';},TypeError);
 for(let i=0;i<25;i++)state.setDestination({...to,id:'target'+i},{position:from});
 assert.equal(state.errors().length,20);
 assert.ok(state.errors().every(e=>e.where==='listener'&&e.message==='bad listener'));
 assert.equal(events.length,26);
 assert.equal(unsubscribe(),true);state.clearDestination();
 assert.equal(state.getSnapshot().status,NAV_STATUS.IDLE);
 assert.equal(state.errors().length,20);
 assert.notEqual(state.getSnapshot(),first);
});

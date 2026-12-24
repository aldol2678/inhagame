import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as after from '../src/navigation/player-auto-move.js';
const base=process.argv[2];if(!base)throw Error('Usage: node replay-auto-move.mjs <M0.3 apps/world>');
const before=await import(pathToFileURL(resolve(base,'src/navigation/player-auto-move.js')));
const oldHud=await import(pathToFileURL(resolve(base,'src/navigation/navigation-hud.js')));
const newHud=await import('../src/navigation/navigation-hud.js');
let seed=92023;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
let operations=0,events=0,assistCalls=0,reroutes=0,hudCases=0;
const seen=new Set(),eventKinds=new Set();
const modes=['GUIDING','PAUSED','ARRIVED','IDLE'];
for(let run=0;run<120;run++){
 const rigs=[before,after].map(mod=>{
   let t=0, rerouteOK=false;const received=[],calls=[];
   const auto=mod.createPlayerAutoMove({clock:{now:()=>t},setAssist:i=>calls.push(['set',i]),clearAssist:()=>calls.push(['clear']),requestReroute:(d,p)=>{calls.push(['reroute',d,p]);return rerouteOK;}});
   auto.onChange((s,e)=>received.push({s,e}));
   return {auto,received,calls,configure:(time,ok)=>{t=time;rerouteOK=ok;}};
 });
 let time=0, dest={id:'d'+run,title:'목적지',x:100,z:10},pos={x:0,z:0};
 for(let step=0;step<100;step++){
   time+=Math.floor(random()*2000); if(random()<.12)pos={x:random()*40,z:random()*8};
   if(step%23===7)dest={...dest,id:'changed'+step};
   const mode=step%17===6?'PAUSED':step%19===9?'ARRIVED':step%31===12?'IDLE':'GUIDING';
   const n={status:mode,destination:mode==='IDLE'?null:dest,nextWaypoint:{x:100,z:10}};
   const action=step===0?'start':step%19===0?'cancel':step%17===0?'pause':step%13===0?'resume':step%11===0?'syncNavigation':step%7===0?'start':'update';
   const ok=random()>.4;
   const out=rigs.map(r=>{r.configure(time,ok);let ret;
      if(action==='update')ret=r.auto.update(n,pos);
      else if(action==='pause'||action==='cancel')ret=r.auto[action]();
      else ret=r.auto[action](n);
      return {ret,state:r.auto.snapshot(),active:r.auto.active,paused:r.auto.paused,events:r.received.splice(0),calls:r.calls.splice(0)};});
   assert.deepEqual(out[0],out[1],`run ${run} step ${step}`);
   operations++;events+=out[0].events.length;assistCalls+=out[0].calls.length;reroutes+=out[0].calls.filter(c=>c[0]==='reroute').length;
   seen.add(out[0].state.status);for(const e of out[0].events)eventKinds.add(e.e);
 }
}
// Same UI attributes, content, ARIA and CSS custom property writes across route states.
function ui(mod){
 const trace=[];const node=name=>({hidden:false,dataset:{},textContent:'',style:{setProperty:(key,v)=>trace.push([name,key,v])},setAttribute:(key,v)=>trace.push([name,key,v]),addEventListener:()=>{}});
 const els={root:node('root'),arrow:node('arrow'),title:node('title'),detail:node('detail'),cancelButton:node('cancel'),announcer:node('announcer')};
 return {hud:mod.createNavigationHud(els),els,trace};
}
const huds=[ui(oldHud),ui(newHud)];
for(let i=0;i<1500;i++){
 const status=modes[i%4], snapshot={active:status!=='IDLE',status,destination:status==='IDLE'?null:{id:'d'+(i%9),title:'목적지'},remainingDistance:random()*2000,guidanceBearing:random()*6-3,destinationBearing:0,pauseReason:i%3===0?'ROUTE_UNAVAILABLE':null,currentSpaceId:'campus'};
 const visible=i%7!==0;
 const out=huds.map(r=>({ret:r.hud.render(snapshot,{visible}),visible:r.hud.visible,els:Object.fromEntries(Object.entries(r.els).map(([k,v])=>[k,{hidden:v.hidden,dataset:{...v.dataset},textContent:v.textContent}])),trace:r.trace.splice(0)}));
 assert.deepEqual(out[0],out[1]);hudCases++;
}
console.log(JSON.stringify({operations,events,assistCalls,reroutes,states:[...seen].sort(),eventKinds:[...eventKinds].sort(),hudCases},null,2));

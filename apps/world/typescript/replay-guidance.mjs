// Cross-check the actual state machine on the existing campus graph, using the same
// deterministic operation sequence, including solver rejection/error and regional pauses.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {campusNavGraph} from '../src/navigation/campus-navigation.js';
import {createRouteSolver} from '../src/navigation/route-solver.js';
import * as candidate from '../src/navigation/navigation-state.js';
const baseRoot=process.argv[2];
if(!baseRoot)throw Error('Usage: node replay-guidance.mjs <base apps/world>');
const before=await import(pathToFileURL(resolve(baseRoot,'src/navigation/navigation-state.js')));
const graph=campusNavGraph(),nodes=graph.nodes(),solver=createRouteSolver(graph);
let seed=882049;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const pick=()=>nodes[Math.floor(rand()*nodes.length)];
let operations=0,events=0,snapshots=0,errors=0;
const statuses=new Set(),labels=new Set(),eventKinds=new Set();
for(let run=0;run<200;run++){
 const rigs=[before,candidate].map(mod=>{
  let time=0,fault='none',safe=true;
  const state=mod.createNavigationState({clock:{now:()=>time},solver:{solve(a,b){if(fault==='throw')throw Error('test solver failure');if(fault==='block')return {ok:false,reason:'BLOCKED',points:[]};return solver.solve(a,b);},segmentSafe:()=>safe}});
  const received=[];
  state.onChange((s,event)=>{received.push({s,event});if(event==='reroute'&&run%2===0)throw Error('test listener fault');});
  return {state,received,mod,t:(v,f,ss)=>{time=v;fault=f;safe=ss;}};
 });
 let time=0;let p=pick(),target=pick();
 const set={id:'p'+run,title:'길안내',x:target.x,z:target.z,mapSourceId:'campus'};
 for(let step=0;step<75;step++){
  time+=Math.floor(rand()*2000);
  const pickOp=rand();const fault=step%19===7?'throw':step%17===5?'block':'none';const safe=step%13!==3;
  const spaceId=step%11===4?'ROOM_A':step%23===3?'BIRYONG_REALM':'campus';
  p=pickOp<.15?target:pick();
  const op=step===0||pickOp<.16?'set':pickOp>.95?'clear':'update';
  const yaw=rand()*6-3;
  const outs=rigs.map(r=>{
   r.t(time,fault,safe);
   try{
    const answer=op==='set'?r.state.setDestination(set,{position:p,spaceId}):op==='clear'?r.state.clearDestination('cancel'):r.state.update({position:p,spaceId,yaw});
    const snap=r.state.getSnapshot();return {answer,snap,label:r.mod.navigationPauseLabel(snap),same:snap===r.state.getSnapshot(),frozen:Object.isFrozen(snap)&&Object.isFrozen(snap.routePoints),errors:r.state.errors(),events:r.received.splice(0)};
   }catch(e){return {error:e.name,message:e.message};}
  });
  assert.deepEqual(outs[0],outs[1],'run '+run+' step '+step);operations++;
  if(outs[0].snap){snapshots++;statuses.add(outs[0].snap.status);labels.add(outs[0].label);events+=outs[0].events.length;for(const e of outs[0].events)eventKinds.add(e.event);errors+=outs[0].errors.length;}
 }
}
console.log(JSON.stringify({nodes:nodes.length,edges:graph.edges().length,operations,snapshots,events,statuses:[...statuses].sort(),eventKinds:[...eventKinds].sort(),labelCount:labels.size,errorReceipts:errors},null,2));

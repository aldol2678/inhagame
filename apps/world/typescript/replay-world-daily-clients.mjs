// Differential replay of exact M06B production daily RPC presentation composition.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createWorldDailyClients} from '../src/life/world-daily-clients.js';
import {rewardLine} from '../src/events/zombie-university-2026/event-ui.js';
const main=execFileSync('git',['show','edcc3e064859fc00c2c7a894c3f57b21af40fbc5:apps/world/src/main.js'],{encoding:'utf8'});
const a=main.indexOf('const dailyQuiz = createDailyQuizClient({'),b=main.indexOf('// Wardrobe P0:',a);
assert.ok(a>=0&&b>a);
const legacyFactory=new Function('o',`const {createDailyQuizClient,createAttendanceClient,wallet,progression,inventory,rewardLine,mcmEventUi,online}=o; ${main.slice(a,b)};return {dailyQuiz,attendance};`);
function rig(legacy){
 const log=[],created=[],online={supabase:null};let failUi=false;
 const wallet={refresh:r=>log.push(['wallet',r])},progression={refresh:r=>log.push(['progression',r])},inventory={refresh:r=>log.push(['inventory',r])};
 const createDailyQuizClient=options=>{created.push('quiz');return options;},createAttendanceClient=options=>{created.push('attendance');return options;};
 const mcmEventUi={showReward:r=>{log.push(['toast',r]);if(failUi)throw Error('ui');},say:(s,ms)=>{log.push(['say',s,ms]);if(failUi)throw Error('ui');}};
 const ctx={createDailyQuizClient,createAttendanceClient,wallet,progression,inventory,rewardLine,mcmEventUi,online};
 const clients=legacy?legacyFactory(ctx):createWorldDailyClients({...ctx,clientAccess:{getClient:()=>online?.supabase??null},getRewardUi:()=>mcmEventUi});
 return {created,run:i=>{let value,error;try{value=i(clients,online,v=>failUi=v)}catch(e){error=e.message;}return {value,error,log:log.splice(0)};}};
}
const entry=(grantType,i)=>({grantType,targetId:grantType==='CURRENCY'?'currency.induck_coin':grantType==='EXP'?'exp.campus':'item.x',status:i%2?'SKIPPED':'GRANTED',granted:i%3,requested:3});
const reward=(entries,i)=>({status:i%2?'PARTIAL_SUCCESS':'SUCCESS',replayed:i%3===0,entries});
let seed=1243;const rng=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
const A=rig(true),B=rig(false);assert.deepEqual(A.created,B.created);
let ops=0,callbacks=0;
for(let i=0;i<2400;i++){
 const kind=rng()%7,c=rng()%5,n=rng()%7,t=rng()%4,entries=Array.from({length:n},(_,k)=>entry(['CURRENCY','ITEM','EXP','OTHER'][rng()%4],k+i));
 const action=(q,online,fail)=>{switch(kind){
  case 0:online.supabase=c===0?null:{account:c};return q.dailyQuiz.getClient();
  case 1:return q.attendance.getClient();
  case 2:return q.dailyQuiz.onRecoveryReadback();
  case 3:return q.attendance.onRecoveryReadback();
  case 4:return q.dailyQuiz.onReward(reward(entries,i));
  case 5:return q.attendance.onRewards(Array.from({length:t},()=>reward(entries,i)));
  case 6:fail(c===0);return;
 }};
 const x=A.run(action),y=B.run(action);assert.deepEqual(x,y,`op ${i}`);ops++;callbacks+=x.log.length;
}
console.log(JSON.stringify({operations:ops,callbacks,clientCreationOrder:A.created,match:true},null,2));

import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldDailyClients} from '../src/life/world-daily-clients.js';
import {rewardLine} from '../src/events/zombie-university-2026/event-ui.js';
const entry=(grantType,granted=1)=>({grantType,targetId:grantType==='CURRENCY'?'currency.induck_coin':grantType==='EXP'?'exp.campus':'item.x',status:'GRANTED',granted});
const reward=(entries,replayed=false,status='SUCCESS')=>({entries,replayed,status});
function rig(){
 const log=[],created=[],readback=name=>({refresh:reason=>log.push([name,reason])});
 let client=null,ui=null;
 const result=createWorldDailyClients({clientAccess:{getClient:()=>{log.push(['client',client?.id??null]);return client;}},
  createDailyQuizClient:options=>{created.push('quiz');return options;},
  createAttendanceClient:options=>{created.push('attendance');return options;},
  wallet:readback('wallet'),progression:readback('progression'),inventory:readback('inventory'),
  getRewardUi:()=>{assert.ok(ui,'UI must only be accessed when existing callback runs');return ui;},rewardLine});
 return {...result,created,log,setClient:v=>client=v,attachUi:()=>{ui={showReward:x=>log.push(['toast',x]),say:(x,ms)=>log.push(['say',x,ms])};}};
}
test('one quiz and one attendance, lazy current client, no boot reads or UI call',()=>{
 const h=rig();assert.deepEqual(h.created,['quiz','attendance']);assert.deepEqual(h.log,[]);
 const a={id:'A'},b={id:'B'};h.setClient(a);assert.equal(h.dailyQuiz.getClient(),a);assert.equal(h.attendance.getClient(),a);
 h.setClient(b);assert.equal(h.dailyQuiz.getClient(),b);assert.equal(h.attendance.getClient(),b);
 h.setClient(null);assert.equal(h.attendance.getClient(),null);assert.equal(h.dailyQuiz.getClient(),null);
});
test('quiz fresh and replay receipts preserve toast ordering and grant-specific readback',()=>{
 for(const replay of [false,true])for(const entries of [[entry('EXP')],[entry('CURRENCY')],[entry('ITEM')],[entry('EXP'),entry('ITEM'),entry('CURRENCY'),entry('ITEM')]]){
  const h=rig();h.attachUi();const r=reward(entries,replay,'PARTIAL_SUCCESS');h.dailyQuiz.onReward(r);
  assert.deepEqual(h.log,[['toast',{status:replay?'ALREADY_CLAIMED':'CLAIMED',replayed:replay,rewardResult:{status:'PARTIAL_SUCCESS',entries}}],['progression','reward'],
  ...(entries.some(x=>x.grantType==='CURRENCY')?[['wallet','reward']]:[]),...(entries.some(x=>x.grantType==='ITEM')?[['inventory','reward']]:[])]);
 }
});
test('attendance reward order is daily, milestones, wallet-only; no daily is still wallet readback',()=>{
 const h=rig();h.attachUi();const daily=reward([entry('CURRENCY',10)]),first=reward([entry('CURRENCY',30)]),second=reward([entry('CURRENCY',50)]);
 h.attendance.onRewards([daily,first,second]);assert.deepEqual(h.log,[['toast',{status:'CLAIMED',replayed:false,rewardResult:{status:'SUCCESS',entries:daily.entries}}],['say','누적 출석 보상\n+30 인덕코인',4500],['say','누적 출석 보상\n+50 인덕코인',4500],['wallet','reward']]);
 h.log.length=0;h.attendance.onRewards([]);assert.deepEqual(h.log,[['wallet','reward']]);
});
test('unknown settlement recovery stays read-only and never accesses reward UI',()=>{
 const h=rig();h.dailyQuiz.onRecoveryReadback();h.attendance.onRecoveryReadback();
 assert.deepEqual(h.log,[['progression','daily-reward-recovery'],['wallet','daily-reward-recovery'],['wallet','daily-reward-recovery']]);
});
test('release uses lazy guest-session auth exclusively, without invoking getter at composition',async()=>{
 let sid='fixture-A',reads=0;
 const clients=createWorldDailyClients({clientAccess:{getSessionId:()=>{reads++;return sid;}},
  createDailyQuizClient:o=>o,createAttendanceClient:o=>o,progression:{refresh(){}},wallet:{refresh(){}},inventory:{refresh(){}},
  getRewardUi:()=>{throw Error('unexpected toast');},rewardLine});
 assert.equal(reads,0);assert.equal('getClient' in clients.dailyQuiz,false);assert.equal('getClient' in clients.attendance,false);
 assert.equal(await clients.dailyQuiz.getSessionId(),'fixture-A');sid='fixture-B';assert.equal(await clients.attendance.getSessionId(),'fixture-B');
 sid=null;assert.equal(await clients.dailyQuiz.getSessionId(),null);assert.equal(reads,3);
});

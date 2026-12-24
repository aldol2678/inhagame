// Compare the old and new *built release* daily clients under synthetic HTTP
// responses. Never call a live endpoint or read a real session.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [oldRoot,newRoot]=process.argv.slice(2).map(p=>resolve(p));
const load=(root,file)=>import(pathToFileURL(resolve(root,file)));
const oldMain=readFileSync(resolve(oldRoot,'src/main.js'),'utf8');
const a=oldMain.indexOf('const dailyQuiz = createDailyQuizClient({'),b=oldMain.indexOf('// Wardrobe P0:',a);
assert.ok(a>=0&&b>a);
const legacyFactory=new Function('o',`const {createDailyQuizClient,createAttendanceClient,wallet,progression,inventory,rewardLine,mcmEventUi,readSnapshotSessionId}=o;${oldMain.slice(a,b)};return {dailyQuiz,attendance};`);
const newMain=readFileSync(resolve(newRoot,'src/main.js'),'utf8');
const signature=newMain.match(/const \{ dailyQuiz, attendance \} = createWorldDailyClients\(\{[\s\S]*?\n\}\);/)?.[0];assert.ok(signature);
const currentFactory=new Function('o',`const {createWorldDailyClients,createDailyQuizClient,createAttendanceClient,wallet,progression,inventory,rewardLine,mcmEventUi,readSnapshotSessionId}=o;${signature};return {dailyQuiz,attendance};`);
const date='2026-09-29',run='11111111-2222-4333-8444-555555555555';
const e=(type,targetId,granted)=>({grantType:type,targetId,status:'GRANTED',requested:granted,granted});
const reward=(id,entries)=>({rewardId:id,status:'SUCCESS',replayed:false,entries});
const attendanceView=done=>({rewardDate:date,month:'2026-09',claimedToday:done,attendedDays:done?1:0,attendedDates:done?[date]:[],dailyCoin:10,nextMilestone:{days:3,bonusCoin:30},milestones:[3,7,14,21].map(days=>({days,bonusCoin:30,claimed:false}))});
const quizView=done=>({rewardDate:date,status:done?'PASSED':'ACTIVE',runId:run,progress:{answered:done?3:2,correct:done?3:2,total:3},rewardPreview:[],...(done?{}:{question:{questionId:'fixture-final',index:2,prompt:'fixture',options:['a','b','c','d']}})});
async function build(root,current){
 const {createAttendanceClient}=await load(root,'src/attendance/attendance-client.js');
 const {createDailyQuizClient}=await load(root,'src/daily-quiz/daily-quiz-client.js');
 const {rewardLine}=await load(root,'src/events/zombie-university-2026/event-ui.js');
 const createWorldDailyClients=current?(await load(root,'src/life/world-daily-clients.js')).createWorldDailyClients:null;
 let sid=null;const calls=[],events=[],fixtures=new Map();
 const getState=()=>{if(!fixtures.has(sid))fixtures.set(sid,{attended:false,quiz:false});return fixtures.get(sid);};
 const fetcher=async(url,options)=>{
  assert.ok(sid);assert.equal(options.headers['X-Session-Id'],sid);assert.equal('Authorization' in options.headers,false);
  calls.push({url,method:options.method??'GET',headers:options.headers,body:options.body??null});
  const state=getState();let data;
  if(url==='/api/world-attendance'){data=attendanceView(state.attended);}
  else if(url==='/api/world-attendance-claim'){assert.equal(options.body,'{}');const replayed=state.attended;state.attended=true;
    data={...attendanceView(true),claimed:!replayed,replayed,rewards:replayed?[]:[reward('attendance.fixture',[e('CURRENCY','currency.induck_coin',10)])]};}
  else if(url==='/api/world-daily-quiz'){data=quizView(state.quiz);}
  else if(url==='/api/world-daily-quiz-answer'){assert.deepEqual(JSON.parse(options.body),{runId:run,questionId:'fixture-final',answerIndex:0});state.quiz=true;
    data={...quizView(true),lastAnswer:{questionId:'fixture-final',index:2,selectedIndex:0,correct:true},reward:reward('quiz.fixture',[e('CURRENCY','currency.induck_coin',50),e('EXP','exp.campus',25)])};}
  else throw Error('unexpected synthetic endpoint '+url);
  return {ok:true,status:200,json:async()=>data};
 };
 const bindClient=create=>options=>{assert.equal('getClient' in options,false);assert.equal(typeof options.getSessionId,'function');return create({...options,fetcher});};
 const readback=name=>({refresh:reason=>events.push([name,reason])});
 const ctx={createDailyQuizClient:bindClient(createDailyQuizClient),createAttendanceClient:bindClient(createAttendanceClient),
  createWorldDailyClients,wallet:readback('wallet'), progression:readback('progression'),inventory:readback('inventory'),rewardLine,
  readSnapshotSessionId:()=>sid,mcmEventUi:{showReward:r=>events.push(['reward',r]),say:(s,ms)=>events.push(['say',s,ms])}};
 const {dailyQuiz,attendance}=(current?currentFactory:legacyFactory)(ctx);
 assert.equal(calls.length,0);
 for(const id of ['fixture-A','fixture-B']){
  sid=id;await Promise.all([dailyQuiz.setAccount(id),attendance.setAccount(id)]);
  assert.equal(dailyQuiz.state,'READY');assert.equal(attendance.state,'READY');
  assert.equal((await attendance.claim()).outcome,'CLAIMED');assert.equal((await attendance.claim()).outcome,'ALREADY_CLAIMED');
  assert.equal((await dailyQuiz.answer(0)).outcome,'OK');assert.equal(dailyQuiz.snapshot.status,'PASSED');
  assert.equal(attendance.snapshot.claimedToday,true);
 }
 sid=null;await Promise.all([dailyQuiz.setAccount(null),attendance.setAccount(null)]);
 assert.equal(dailyQuiz.state,'SIGNED_OUT');assert.equal(attendance.state,'SIGNED_OUT');assert.equal((await attendance.claim()).outcome,'SIGNED_OUT');
 return {calls,events};
}
const old=await build(oldRoot,false),candidate=await build(newRoot,true);
assert.deepEqual(candidate,old);
console.log(JSON.stringify({same:true,syntheticAccounts:2,httpRequests:old.calls.length,rewardAndReadbackEvents:old.events.length,headers:'X-Session-Id only; no Authorization',liveNetwork:false},null,2));

// Differential probe: feed the same synthetic World state to the exact M05
// initialization block and to the M06 composition. No browser or backend.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createWorldAutoMove} from '../src/navigation/world-auto-move.js';
import {createAutoMoveHud} from '../src/navigation/auto-move-hud.js';
import {createPlayerAutoMove,bindAutoMoveManualCancellation,AUTO_MOVE_CANCEL_REASON} from '../src/navigation/player-auto-move.js';
import {createNavigationState} from '../src/navigation/navigation-state.js';
const base=execFileSync('git',['show','6b8fffd282da64305f170c826958d675fed48430:apps/world/src/main.js'],{encoding:'utf8'});
const block=base.slice(base.indexOf('const autoMoveHud = document.getElementById("auto-move-hud");'),base.indexOf('const renderNavigationHud'));
const makeLegacy=new Function('createAutoMoveHud','createPlayerAutoMove','bindAutoMoveManualCancellation','AUTO_MOVE_CANCEL_REASON','CAMPUS_NAV_SPACE','o',
`const {document,window,navigation,controller,seats,rooms,biryongRealm,follow,lobbyWorld,lobbyTransition,player,navigationSpaceId,npcTest,showWorldStatus,worldActionsSuspended}=o;
let playerAutoMove=null,unbindAutoMoveManual=null;
${block}
return playerAutoMove;`);
class Node extends EventTarget{constructor(){super();this.hidden=true;this.dataset={};this.textContent='';}}
const event=(type,props)=>Object.assign(new Event(type),props);
const solver={solve:(from,to)=>({ok:true,mode:'DIRECT',reason:null,points:[from,to],distance:Math.hypot(to.x-from.x,to.z-from.z)}),segmentSafe:()=>true};
const createRig=legacy=>{
 const pos={x:0,z:0},nodes=new Map(),log=[],window=new Node(),eventCounts={};
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);}};
 const navigation=createNavigationState({solver});
 const controller={mounted:false,onGroundMount:false,setAssistedMovement:i=>log.push(['assist',i]),clearAssistedMovement:()=>log.push(['clear'])};
 const seats={isSeated:false},rooms={insideRoom:false},biryongRealm={inCampus:true},follow={active:false},lobbyWorld={active:false},lobbyTransition={active:false};
 let space='campus',blocked=false;
 const navigationSpaceId=()=>space,npcTest={observeAutoMove:(s,e)=>{log.push(['auto',s,e]);eventCounts[e]=(eventCounts[e]??0)+1;},observeNavigation:s=>log.push(['nav',s])},showWorldStatus=m=>log.push(['status',m]),worldActionsSuspended=()=>blocked;
 const canUseAutoMove=()=> (!controller.mounted||controller.onGroundMount)&&!seats.isSeated&&!rooms.insideRoom&&biryongRealm.inCampus&&!follow.active&&!lobbyWorld.active&&!lobbyTransition.active;
 const auto=legacy?makeLegacy(createAutoMoveHud,createPlayerAutoMove,bindAutoMoveManualCancellation,AUTO_MOVE_CANCEL_REASON,'campus',{document,window,navigation,controller,seats,rooms,biryongRealm,follow,lobbyWorld,lobbyTransition,player:{getLocalPosition:()=>pos},navigationSpaceId,npcTest,showWorldStatus,worldActionsSuspended}):
  createWorldAutoMove({navigation,navigationSpaceId,campusSpaceId:'campus',getPosition:()=>pos,getElement:id=>document.getElementById(id),windowTarget:window,canUseAutoMove,isMounted:()=>Boolean(controller.mounted),onGroundMount:()=>controller.onGroundMount,setAssist:i=>controller.setAssistedMovement(i),clearAssist:()=>controller.clearAssistedMovement(),observeAutoMove:(s,e)=>npcTest.observeAutoMove(s,e),observeNavigation:s=>npcTest.observeNavigation(s),showWorldStatus,shouldIgnoreEscape:worldActionsSuspended});
 const op=(n,v)=>{
  switch(n){
   case 0: return navigation.setDestination({id:'d'+(v%3),x:40+v%10,z:50,mapSourceId:space},{position:pos,spaceId:space});
   case 1: return auto.start(navigation.getSnapshot());
   case 2: return auto.update(navigation.getSnapshot(),pos);
   case 3: return window.dispatchEvent(event('keydown',{code:['KeyW','KeyF','KeyM','Escape'][v%4]}));
   case 4: return document.getElementById('joystick').dispatchEvent(event('pointerdown',{}));
   case 5: return document.getElementById('auto-move-resume').dispatchEvent(event('click',{}));
   case 6: return document.getElementById('auto-move-cancel').dispatchEvent(event('click',{}));
   case 7: return navigation.clearDestination('cancel');
   case 8: controller.mounted=v%2===0;controller.onGroundMount=v%3===0;return;
   case 9: follow.active=v%2===0;blocked=v%3===0;return;
   case 10: pos.x=v%9;pos.z=v%7;return navigation.update({position:pos,spaceId:space});
   case 11: space=v%2===0?'campus':'BIRYONG_REALM';biryongRealm.inCampus=space==='campus';return navigation.update({position:pos,spaceId:space});
   case 12: return window.dispatchEvent(event('pagehide',{persisted:v%2===0}));
  }
 };
 const snapshot=()=>({auto:auto.snapshot(),nav:navigation.getSnapshot(),hud:[...nodes].map(([id,e])=>[id,e.hidden,e.dataset.status,e.textContent]),log:log.splice(0)});
 return {op,snapshot,eventCounts};
};
const clock=Date.now;let now=1000;Date.now=()=>now;
try{
 const a=createRig(true),b=createRig(false);let seed=104813;
 const rng=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const prelude=[[0,1,100],[1,0,100],[2,0,100],[3,0,100],[5,0,100],[2,0,100],[2,0,3000],[2,0,3000],[0,2,100],[1,0,100],[6,0,100],[8,2,100],[5,0,100],[8,1,100],[5,0,100],[7,0,100],[0,1,100],[1,0,100],[12,2,100],[4,0,100],[5,0,100],[12,1,100],[3,0,100],[7,0,100]];
 const random=3600,operations=prelude.length+random;let callbacks=0;
 assert.deepEqual(a.snapshot(),b.snapshot());
 for(let i=0;i<operations;i++){
  const [n,v,delta]=i<prelude.length?prelude[i]:[rng()%13,rng()%1000,50+(rng()%500)];now+=delta;
  assert.deepEqual(a.op(n,v),b.op(n,v),`return ${i}`);const x=a.snapshot(),y=b.snapshot();callbacks+=x.log.length;assert.deepEqual(x,y,`snapshot ${i}`);
 }
 assert.deepEqual(a.eventCounts,b.eventCounts);
 console.log(JSON.stringify({operations,callbacks,eventCounts:a.eventCounts,match:true},null,2));
}finally{Date.now=clock;}

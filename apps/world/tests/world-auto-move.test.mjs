import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldAutoMove } from '../src/navigation/world-auto-move.js';
import { createNavigationState } from '../src/navigation/navigation-state.js';

class Node extends EventTarget {
  constructor(){ super(); this.hidden=true; this.dataset={}; this.textContent=''; }
}
const event=(type,fields={})=>Object.assign(new Event(type),fields);
const directSolver={solve:(from,to)=>({ok:true,mode:'DIRECT',reason:null,points:[from,to],distance:Math.hypot(to.x-from.x,to.z-from.z)}),segmentSafe:()=>true};
function rig({noNavigation=false}={}){
  let allowed=true, mounted=false, ground=false, ignoreEscape=false, space='campus';
  const pos={x:0,z:0}, nodes=new Map(), windowTarget=new Node(), log=[];
  const getElement=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
  const navigation=noNavigation?null:createNavigationState({solver:directSolver,guidanceSpaceId:'campus'});
  const auto=createWorldAutoMove({navigation,navigationSpaceId:()=>space,campusSpaceId:'campus',getPosition:()=>pos,getElement,windowTarget,
    canUseAutoMove:()=>allowed,isMounted:()=>mounted,onGroundMount:()=>ground,
    setAssist:intent=>log.push(['assist',intent]),clearAssist:()=>log.push(['clear']),
    observeAutoMove:(s,e)=>log.push(['auto',e,s.status]),observeNavigation:s=>log.push(['nav',s.destination?.mapSourceId]),
    showWorldStatus:s=>log.push(['status',s]),shouldIgnoreEscape:()=>ignoreEscape});
  const destination=(mapSourceId='campus')=>navigation.setDestination({id:'demo',x:40,z:50,mapSourceId},{position:pos,spaceId:space});
  return {auto,navigation,destination,nodes,windowTarget,log,setAllowed:v=>allowed=v,setMounted:(m,g)=>{mounted=m;ground=g;},
    setIgnoreEscape:v=>ignoreEscape=v,setSpace:v=>space=v,fire:(name,type,fields)=>getElement(name).dispatchEvent(event(type,fields))};
}
test('no guidance constructs no auto session or input listeners',()=>{
 const h=rig({noNavigation:true}); assert.equal(h.auto,null); assert.equal(h.nodes.size,5); assert.deepEqual(h.log,[]);
 assert.doesNotThrow(()=>h.fire('auto-move-resume','click'));assert.deepEqual(h.log,[]);
});
test('HUD, manual pause, flight rejection, current-position resume, terminal route clear',()=>{
 const h=rig();const snap=h.destination();assert.equal(h.auto.start(snap),true);
 assert.equal(h.nodes.get('auto-move-hud').dataset.status,'MOVING');
 h.windowTarget.dispatchEvent(event('keydown',{code:'KeyW'}));assert.equal(h.auto.paused,true);
 assert.equal(h.nodes.get('auto-move-hud').dataset.status,'PAUSED');
 h.setAllowed(false);h.setMounted(true,false);h.fire('auto-move-resume','click');
 assert.equal(h.log.at(-1)[1],'비행 탈것 자동이동은 아직 지원하지 않아요');
 h.setMounted(false,false);h.fire('auto-move-resume','click');
 assert.equal(h.log.at(-1)[1],'지금은 자동이동을 재개할 수 없어요');
 h.setAllowed(true);h.fire('auto-move-resume','click');assert.equal(h.auto.active,true);
 h.navigation.clearDestination('cancel');assert.equal(h.auto.snapshot().status,'CANCELLED');assert.equal(h.nodes.get('auto-move-hud').hidden,true);
});
test('campus-only quest observer and persisted pagehide preserve manual cancellation; real unload removes it',()=>{
 const h=rig();h.destination();assert.equal(h.log.filter(e=>e[0]==='nav').length,1);
 h.setSpace('BIRYONG_REALM');h.destination('BIRYONG_REALM');
 assert.equal(h.log.filter(e=>e[0]==='nav').length,1);
 h.setSpace('campus');h.auto.start(h.destination());
 h.setIgnoreEscape(true);h.windowTarget.dispatchEvent(event('keydown',{code:'Escape'}));assert.equal(h.auto.active,true);
 h.windowTarget.dispatchEvent(event('pagehide',{persisted:true}));
 h.fire('joystick','pointerdown');assert.equal(h.auto.paused,true);
 h.auto.resume(h.navigation.getSnapshot());h.windowTarget.dispatchEvent(event('pagehide',{persisted:false}));
 h.windowTarget.dispatchEvent(event('keydown',{code:'KeyW'}));h.fire('joystick','pointerdown');
 assert.equal(h.auto.active,true);
 h.fire('auto-move-cancel','click');assert.equal(h.auto.paused,true); // same existing HUD callback lifetime
});

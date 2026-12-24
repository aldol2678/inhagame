// Offline differential replay of exact M06A map bindings against M06B.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createWorldNavigationControls,createFullMapNavigationAdapter,createFullMapAutoMoveControls} from '../src/navigation/world-map-navigation.js';
import {createPlayerAutoMove} from '../src/navigation/player-auto-move.js';
import {createNavigationState} from '../src/navigation/navigation-state.js';
const source=execFileSync('git',['show','016ce307c5e81c83b99decbec2ac6e2f90d35cde:apps/world/src/main.js'],{encoding:'utf8'});
const start=source.indexOf('const renderNavigationHud = () => {');
const controls=source.slice(start,source.indexOf('// Housing H3:',start));
const mapStart=source.indexOf('const fullMapNavigation = navigation && campusNavigation ? {');
const map=source.slice(mapStart,source.indexOf('// Mini-map / Full Map',mapStart));
const autoStart=source.indexOf('    canAutoMove: () => canUseAutoMove(),');
const auto=source.slice(autoStart,source.indexOf('    zoomInButton:',autoStart));
assert.ok(start>=0&&mapStart>=0&&autoStart>=0);
const legacyFactory=new Function('o',`const {navigation,navigationHud,navigationSpaceId,WORLD_REGION_ID,player,lobbyWorld,lobbyTransition,fullMap,campusNavigation,navigationProviderFor,getAutoMove,canUseAutoMove,showWorldStatus,smartphone,console}=o;
let playerAutoMove=getAutoMove();
${controls}
${map}
const autoControls={${auto}};
return {renderNavigationHud,setNavigationTarget,fullMapNavigation,autoControls};`);
const direct={solve:(a,b)=>({ok:true,mode:'DIRECT',reason:null,points:[a,b],distance:Math.hypot(a.x-b.x,a.z-b.z)}),segmentSafe:()=>true};
const B='BIRYONG_REALM', target=(id,space='campus')=>({id,title:'destination',x:40,z:60,mapSourceId:space});
function makeRig(legacy,{absent=false,noCampus=false,fail=false}={}){
 const nav=absent?null:createNavigationState({solver:fail?{solve:()=>({ok:false,reason:'BLOCKED',points:[]})}:direct});
 let space='campus',allowed=true,missing=false,throwHud=false,throwProvider=false;
 const log=[],lobbyWorld={active:false},lobbyTransition={active:false},fullMap={openState:false};
 const navigationHud={render(s,o){if(throwHud)throw Error('fixture');log.push(['hud',s?.status,o.visible]);}};
 const warn=(...args)=>log.push(['warn',args[0],args[1]?.message]);
 const provider={poiTarget:(poi,id)=>{if(throwProvider)throw Error('provider');log.push(['poi',poi?.poiId,id]);return poi?.poiId?target('poi:'+poi.poiId,id):null;},mapPointTarget:(p,id)=>{if(throwProvider)throw Error('provider');log.push(['point',p,id]);return p?{supported:true,reason:null,walkwayDistance:0,target:{...p,id:'point:a',mapSourceId:id}}:{supported:false,reason:'INVALID'};}};
 const navigationProviderFor=id=>!missing&&(id==='campus'||id===B)?provider:null;
 const navigationSpaceId=()=>space,player={getLocalPosition:()=>({x:0,z:0})};
 const autoMove=createPlayerAutoMove({clearAssist:()=>log.push(['clear-assist'])}),getAutoMove=()=>autoMove;
 const showWorldStatus=s=>log.push(['status',s]),canUseAutoMove=()=>allowed,smartphone={navigationStarted:d=>log.push(['started',d?.id])};
 let c,f,a;
 if(legacy){const r=legacyFactory({navigation:nav,navigationHud,navigationSpaceId,WORLD_REGION_ID:{BIRYONG_REALM:B},player,lobbyWorld,lobbyTransition,fullMap,campusNavigation:noCampus?null:provider,navigationProviderFor,getAutoMove,canUseAutoMove,showWorldStatus,smartphone,console:{warn}});c=r;f=r.fullMapNavigation;a=r.autoControls;}
 else{c=createWorldNavigationControls({navigation:nav,navigationHud,navigationSpaceId,biryongRegionId:B,getPosition:player.getLocalPosition,isHudVisible:()=>!lobbyWorld.active&&!lobbyTransition.active&&fullMap?.openState!==true,warn});
 f=createFullMapNavigationAdapter({navigation:nav,hasCampusNavigation:!noCampus,navigationSpaceId,navigationProviderFor,setNavigationTarget:c.setNavigationTarget});
 a=createFullMapAutoMoveControls({getAutoMove,canUseAutoMove,showWorldStatus,navigationStarted:d=>smartphone.navigationStarted(d)});}
 f?.onChange((s,e)=>log.push(['update',s.status,e,s.destination?.id]));
 const execute=(i,v)=>{
  const region=['campus',B,'room'][v%3],poi={poiId:'x'+v%4},t=target('poi:x'+v%4,region);
  switch(i){
   case 0: space=region;return;
   case 1: return f?.canNavigate(region);
   case 2: return f?.setPoi(v%5?poi:null,region);
   case 3: return f?.setTarget(v%5?t:null);
   case 4: return f?.resolveMapPoint(v%5?{x:2,z:3}:null,region);
   case 5: return c.setNavigationTarget(v%3?t:null);
   case 6: return f?.clear();
   case 7: return c.renderNavigationHud();
   case 8: missing=v%2===0;throwProvider=v%7===0;return;
   case 9: lobbyWorld.active=v%2===0;lobbyTransition.active=v%5===0;fullMap.openState=v%3===0;throwHud=v%7===0;return;
   case 10: return a.onAutoMove(nav?.getSnapshot());
   case 11: return autoMove.pause();
   case 12: return a.isAutoMoveActive(v%2?poi:{mapPoint:true,target:t});
   case 13: return a.isAutoMovePaused(v%2?poi:{mapPoint:true,target:t});
   case 14: allowed=v%2===0;return a.canAutoMove();
  }
 };
 return {run:(i,v)=>{let result;try{result={value:execute(i,v)}}catch(e){result={error:e.message}}return {result,nav:nav?.getSnapshot(),auto:autoMove.snapshot(),log:log.splice(0)};}};
}
const originalNow=Date.now;let now=1000;Date.now=()=>now;
try{
 let seed=1798009;const rand=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 let count=0,events=0;
 for(const opts of [{},{absent:true},{noCampus:true},{fail:true}]){
  const a=makeRig(true,opts),b=makeRig(false,opts);
  const prelude=[[0,0],[2,3],[10,0],[11,0],[10,0],[12,3],[13,3],[7,0],[6,0],[0,1],[2,1],[4,1],[8,0],[4,1],[9,0],[7,0]];
  for(let j=0;j<900+prelude.length;j++){now+=100;const [i,v]=j<prelude.length?prelude[j]:[rand()%15,rand()%1000];const x=a.run(i,v),y=b.run(i,v);assert.deepEqual(y,x,`fixture ${JSON.stringify(opts)} op ${j} ${i}/${v}`);count++;events+=x.log.length;}
 }
 console.log(JSON.stringify({operations:count,callbacks:events,fixtures:4,match:true},null,2));
}finally{Date.now=originalNow;}

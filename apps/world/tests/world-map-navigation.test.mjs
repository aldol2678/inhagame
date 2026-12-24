import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldNavigationControls,createFullMapNavigationAdapter,createFullMapAutoMoveControls} from '../src/navigation/world-map-navigation.js';
import {createNavigationState} from '../src/navigation/navigation-state.js';
import {createPlayerAutoMove} from '../src/navigation/player-auto-move.js';
const direct={solve:(a,b)=>({ok:true,mode:'DIRECT',reason:null,points:[a,b],distance:Math.hypot(a.x-b.x,a.z-b.z)}),segmentSafe:()=>true};
const target=(id,space='campus')=>({id,title:'destination',x:40,z:60,mapSourceId:space});
const B='BIRYONG_REALM';
function rig({absent=false,noCampus=false,fail=false,missing=false}={}){
 const log=[],nav=absent?null:createNavigationState({solver:fail?{solve:()=>({ok:false,reason:'BLOCKED',points:[]})}:direct});
 let space='campus',visible=true,throwHud=false;
 const getPosition=()=>({x:0,z:0}),navigationSpaceId=()=>space;
 const c=createWorldNavigationControls({navigation:nav,navigationHud:{render(s,opts){if(throwHud)throw Error('fixture');log.push(['hud',s?.status,opts.visible]);}},navigationSpaceId,biryongRegionId:B,getPosition,isHudVisible:()=>visible,warn:(...a)=>log.push(['warn',a[0]])});
 const provider={poiTarget:(poi,id)=>poi?.poiId?target('poi:'+poi.poiId,id):null,mapPointTarget:(p,id)=>p?{supported:true,reason:null,walkwayDistance:0,target:{...p,id:'point:a',mapSourceId:id}}:{supported:false,reason:'INVALID'}};
 const map=createFullMapNavigationAdapter({navigation:nav,hasCampusNavigation:!noCampus,navigationSpaceId,navigationProviderFor:id=>!missing&&(id==='campus'||id===B)?provider:null,setNavigationTarget:c.setNavigationTarget});
 return {nav,map,c,log,setSpace:s=>space=s,setVisible:v=>visible=v,setThrowHud:v=>throwHud=v};
}
test('null navigation or campus provider gate preserves absent adapter',()=>{
 let h=rig({absent:true});assert.equal(h.map,null);assert.equal(h.c.setNavigationTarget(target('a')),false);
 h.c.renderNavigationHud();assert.deepEqual(h.log,[['hud',undefined,true]]);
 h=rig({noCampus:true});assert.equal(h.map,null);assert.equal(h.nav.getSnapshot().status,'IDLE');
});
test('space mismatch and unavailable provider preserve routes; clear and subscription flow',()=>{
 const h=rig(),changes=[];const off=h.map.onChange((s,e)=>changes.push([s.status,e]));
 assert.equal(h.map.canNavigate('campus'),true);assert.equal(h.map.setPoi({poiId:'hall'},'campus'),true);
 const prev=h.map.snapshot();assert.equal(prev.destination.id,'poi:hall');
 assert.equal(h.map.setPoi({poiId:'other'},B),false);assert.equal(h.map.setTarget(target('b',B)),false);
 assert.equal(h.map.snapshot(),prev);
 assert.deepEqual(h.map.resolveMapPoint({x:0,z:0},B),{supported:false,reason:'INVALID'});
 h.setSpace('room');assert.equal(h.map.canNavigate('room'),false);assert.equal(h.map.setPoi({poiId:'x'},'room'),false);
 assert.deepEqual(h.map.resolveMapPoint({x:0,z:0},'room'),{supported:false,reason:'INDOOR'});
 assert.equal(h.map.snapshot(),prev);assert.equal(h.map.clear(),true);assert.equal(h.map.snapshot().status,'IDLE');
 assert.ok(changes.length>=2);off();
});
test('Biryong route failure returns false; Campus preserves historical destination return',()=>{
 const h=rig({fail:true});assert.equal(h.c.setNavigationTarget(target('x')),true);h.setSpace(B);
 assert.equal(h.map.canNavigate(B),true);assert.equal(h.map.setTarget(target('y',B)),false);
 assert.equal(h.nav.getSnapshot().destination.mapSourceId,B);assert.equal(h.nav.getSnapshot().status,'PAUSED');
 const v=rig();v.setSpace(B);assert.equal(v.map.setTarget(target('z',B)),true);
 assert.equal(v.map.resolveMapPoint({x:3,z:4},B).target.mapSourceId,B);
});
test('HUD lazy visibility and errors stay best effort',()=>{
 const h=rig();h.c.setNavigationTarget(target('x'));h.c.renderNavigationHud();h.setVisible(false);h.c.renderNavigationHud();h.setThrowHud(true);h.c.renderNavigationHud();
 assert.deepEqual(h.log,[['hud','GUIDING',true],['hud','GUIDING',false],['warn','Navigation HUD render failed:']]);
});
test('map auto-start and same-target resume, point/POI indicators, unavailable status',()=>{
 const h=rig();h.map.setPoi({poiId:'hall'},'campus');const snap=h.map.snapshot();let auto=null,allowed=true;
 const log=[];const a=createFullMapAutoMoveControls({getAutoMove:()=>auto,canUseAutoMove:()=>allowed,showWorldStatus:s=>log.push(['message',s]),navigationStarted:d=>log.push(['started',d.id])});
 assert.equal(a.onAutoMove(snap),false);assert.equal(a.isAutoMoveActive({poiId:'hall'}),false);
 auto=createPlayerAutoMove();assert.equal(a.canAutoMove(),true);allowed=false;assert.equal(a.canAutoMove(),false);allowed=true;
 assert.equal(a.onAutoMove(snap),true);assert.equal(a.isAutoMoveActive({poiId:'hall'}),true);assert.equal(a.isAutoMoveActive({mapPoint:true,target:{id:'poi:hall'}}),true);
 auto.pause();assert.equal(a.isAutoMovePaused({poiId:'hall'}),true);assert.equal(a.onAutoMove(snap),true);assert.equal(a.isAutoMovePaused({poiId:'hall'}),false);
 assert.deepEqual(log,[['message','자동이동 경로를 준비하지 못했어요'],['started','poi:hall'],['started','poi:hall']]);
});

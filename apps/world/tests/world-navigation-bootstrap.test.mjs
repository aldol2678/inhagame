import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldNavigation } from '../src/navigation/world-navigation-bootstrap.js';
import { createAutoMoveHud } from '../src/navigation/auto-move-hud.js';

function fixture(overrides={}) {
 let space="campus";
 const events=[];
 const provider=name=>({solver:{solve:(a,b)=>({name,a,b})},segmentSafe:()=>name==="campus"});
 const campus=provider("campus"),biryong=provider("biryong");
 const result=createWorldNavigation({
  navigationSpaceId:()=>space,getElement:id=>({id}),
  createCampusNavigation:()=>{events.push("campus");return campus},
  createBiryongNavigation:()=>{events.push("biryong");return biryong},
  createNavigationState:options=>({options,clearDestination:r=>events.push(r)}),
  createNavigationHud:options=>({options}),warn:(...args)=>events.push(args[0]),...overrides
 });
 return {result,events,campus,biryong,setSpace:s=>{space=s}};
}
test('world navigation composition routes dynamically to regional providers, not room local coordinates',()=>{
 const {result,events,campus,biryong,setSpace}=fixture();
 const solver=result.navigation.options.solver;
 assert.equal(result.campusNavigation,campus);assert.equal(result.biryongNavigation,biryong);
 const a={x:1,z:2},b={x:3,z:4};
 assert.equal(solver.solve(a,b).name,"campus");assert.equal(solver.segmentSafe(a,b),true);
 setSpace("BIRYONG_REALM");assert.equal(solver.solve(a,b).name,"biryong");assert.equal(solver.segmentSafe(a,b),false);
 setSpace("ROOM_01");assert.deepEqual(solver.solve(a,b),{ok:false,reason:"SPACE_UNAVAILABLE",points:[]});
 assert.equal(solver.segmentSafe(a,b),true);
 result.navigationHud.options.onCancel();assert.deepEqual(events,["campus","biryong","cancel"]);
});
test('regional provider failure retains campus guide, outer HUD failure drops guidance only',()=>{
 const a=fixture({createBiryongNavigation(){throw Error("region unavailable")}});
 assert.equal(a.result.biryongNavigation,null);assert.ok(a.result.campusNavigation);assert.ok(a.result.navigation);
 assert.match(a.events.at(-1),/Biryong guidance unavailable/);
 const b=fixture({createNavigationHud(){throw Error("DOM absent")}});
 assert.equal(b.result.navigation,null);assert.equal(b.result.navigationHud,null);assert.ok(b.result.campusNavigation);
 assert.match(b.events.at(-1),/maps continue without routes/);
});
test('a look of the campus may bring its own guide: routes come from it at once, the realm keeps its own',()=>{
 const {result,setSpace,biryong}=fixture();
 const solver=result.navigation.options.solver,own=result.campusNavigation;
 const streets={solver:{solve:(a,b)=>({name:"streets",a,b})},segmentSafe:()=>false};
 result.setCampusNavigation(streets);
 assert.equal(result.navigationProviderFor("campus"),streets);
 assert.equal(solver.solve({},{}).name,"streets");assert.equal(solver.segmentSafe({},{}),false);
 setSpace("BIRYONG_REALM");assert.equal(solver.solve({},{}).name,"biryong");assert.equal(result.navigationProviderFor("BIRYONG_REALM"),biryong);
 setSpace("campus");result.setCampusNavigation(own);assert.equal(solver.solve({},{}).name,"campus");
});
test('auto-move HUD preserves existing state-dependent copy and does not read absent HUD state',()=>{
 function node(){return {textContent:"",hidden:false,dataset:{}};}
 const root=node(),title=node(),detail=node(),cancelButton=node(),resumeButton=node();
 let state=null, mounted=false;
 const render=createAutoMoveHud({root,title,detail,cancelButton,resumeButton,getState:()=>state,onGroundMount:()=>mounted});
 assert.equal(render(),false);assert.equal(root.hidden,true);assert.equal(root.dataset.status,"IDLE");
 state={status:"PREPARING",active:true,destinationTitle:"본관"};assert.equal(render(),true);assert.equal(detail.textContent,"경로 준비 중");
 state={...state,status:"MOVING"};render();assert.equal(detail.textContent,"자동으로 걷는 중");
 mounted=true;render();assert.equal(detail.textContent,"탈것으로 자동이동 중");
 state={...state,status:"PAUSED",active:false};render();assert.equal(detail.textContent,"일시정지됨 · 현재 위치에서 재개");assert.equal(cancelButton.hidden,true);assert.equal(resumeButton.hidden,false);
 state={...state,status:"CANCELLED",active:false};assert.equal(render(),false);assert.equal(root.hidden,true);
 assert.equal(createAutoMoveHud({root:null,title:null,detail:null,cancelButton:null,resumeButton:null,getState(){throw Error("must not read")},onGroundMount:()=>false})(),false);
});

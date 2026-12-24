import {test} from "node:test";
import assert from "node:assert/strict";
import {createWorldFurnitureSceneBindings} from "../src/rooms/world-furniture-scene-bindings.js";

const box = {id:"chair_1",minX:0,maxX:1,minZ:0,maxZ:1};
const item = {id:"chair_1",itemId:"chair",surface:"floor",x:0,z:0,yaw:0};
const state = (objects=[item],editing=false) => ({objects,editing,roomId:"r1",role:"owner",revision:1,dirty:false,pending:false,reading:false,error:null,ready:true});
function fixture(overrides={}) {
  const calls=[];
  const data={busy:false,currentSpace:"ROOM_PERSONAL_BASIC",seated:false,position:{x:.5,y:0,z:.5},obstacles:[box],notices:[],editor:true,client:true,minimap:true,fullMap:true,trophy:true,cooking:true,...overrides};
  const call=(...args)=>calls.push(args);
  const map={id:"room",radiusWorld:4,label:"내 방"};
  const d={
    rooms:()=>({get currentSpace(){return data.currentSpace;},status:()=>({busy:data.busy})}),
    player:{getLocalPosition:()=>data.position,setLocalPosition:(...coords)=>call("move",...coords)},
    controller:{get velocityY(){return 2;},set velocityY(v){call("velocity",v);}},
    spawn:{position:{x:1,y:1.15,z:2}},
    personalRoomScene:{ownedFurniture:{get obstacles(){return data.obstacles;},placementNotices:()=>data.notices,setObjects:objects=>call("objects",objects)}},
    seating:{beforeController:()=>call("seating")},seats:{get isSeated(){return data.seated;}},
    roomFurniture:()=>data.client?{state:()=>{call("state");return state();}}:null,
    furnitureEditor:()=>data.editor?{update:s=>call("editor",s)}:null,
    minimap:()=>data.minimap?{setDataSource:(...args)=>call("mini",...args)}:null,
    fullMap:()=>data.fullMap?{setDataSource:(...args)=>call("full",...args)}:null,
    createRoomMapDataSource:room=>{call("map",room);return map;},
    setPersonalRoomMapFurniture:objects=>call("mapFurniture",objects),
    showWorldStatus:m=>call("notice",m),shopPanel:{render:()=>call("shop")},
    trophyDisplay:()=>data.trophy?{update:()=>call("trophy")}:null,
    cookingFeature:()=>data.cooking?{update:()=>call("cook")}:null
  };
  return {calls,data,d,map,bindings:createWorldFurnitureSceneBindings(d)};
}
const names=f=>f.calls.map(c=>c[0]);

test("changed snapshot updates exact scene/map/seating/collision/notification/UI order",()=>{
  const f=fixture({notices:[{notice:"공지1"},{notice:"공지2"}]});
  const s=state();
  f.bindings.onFurnitureChange(s);
  assert.deepEqual(f.calls,[
    ["objects",s.objects],["mapFurniture",s.objects],["map","ROOM_PERSONAL_BASIC"],
    ["mini",f.map,{id:f.map.id,indoor:true,radiusWorld:4}],
    ["full",f.map,{id:f.map.id,label:"내 방"}],["seating"],
    ["velocity",0],["move",1,1.15,2],["notice","공지1"],["editor",s],["shop"],["trophy"],["cook"]
  ]);
  f.calls.length=0; f.bindings.onFurnitureChange(state([{...item}]));
  assert.deepEqual(names(f),["editor","shop","trophy","cook"],"equal signature skips scene rebuild, map and seat; still refreshes panels");
});

test("late readback while busy or outside room updates scene/cache but not active map/seats/motion/notice",()=>{
  for (const opts of [{busy:true},{currentSpace:"DORM_1_LOBBY"}]) {
    const f=fixture({...opts,notices:[{notice:"공지"}]}); f.bindings.onFurnitureChange(state());
    assert.deepEqual(names(f),["objects","mapFurniture","editor","shop","trophy","cook"]);
    f.calls.length=0;f.bindings.onVisualChange();assert.deepEqual(f.calls,[]);
  }
});

test("overlap correction preserves strict margin and personal fixture/id exclusion",()=>{
  for (const [pos,obstacles,moves] of [
    [{x:-.24,y:0,z:.5},[box],false],[{x:-.239,y:0,z:.5},[box],true],
    [{x:1.24,y:0,z:.5},[box],false],[{x:.5,y:0,z:1.239},[box],true],
    [{x:.5,y:0,z:.5},[{...box,id:"personal_chair"}],false],
    [{x:.5,y:0,z:.5},[{...box,id:""}],false],
    [{x:.5,y:0,z:.5},[],false]
  ]) {
    const f=fixture({position:pos,obstacles});f.bindings.moveOutOfFurniture();
    assert.deepEqual(f.calls,moves?[["velocity",0],["move",1,1.15,2]]:[]);
  }
});

test("editing or still seated prevents on-change collision correction; visual changes clear standing overlap even during edit",()=>{
  for(const seated of [false,true]) {
    const f=fixture({seated}); f.bindings.onFurnitureChange(state([item],true));
    assert.ok(!names(f).includes("move"));f.calls.length=0;
    f.bindings.onVisualChange();
    assert.deepEqual(names(f),seated?["seating","state","editor"]:["seating","velocity","move","state","editor"]);
  }
});

test("visual-change resolves seating first and uses latest nullable peers; optional editor skips state read",()=>{
  const f=fixture({editor:false,client:false,notices:[{notice:"공지"}]});
  f.d.seating.beforeController=()=>{f.calls.push(["seating"]);f.data.seated=false;};
  f.data.seated=true;f.bindings.onVisualChange();
  assert.deepEqual(names(f),["seating","velocity","move","notice"]);
  f.calls.length=0;f.data.client=true;f.bindings.onVisualChange();
  assert.deepEqual(names(f),["seating","velocity","move"]);f.calls.length=0;
  f.data.editor=true;f.bindings.onVisualChange();
  assert.deepEqual(names(f),["seating","velocity","move","state","editor"]);
});

test("notice dedupe includes entire array, clears when empty, and suppressed notices can later display",()=>{
  const f=fixture({busy:true,notices:[{notice:"A"},{notice:"B"}]});
  f.bindings.announceFurnitureCompatibility();assert.deepEqual(f.calls,[]);
  f.data.busy=false;f.bindings.announceFurnitureCompatibility();
  f.bindings.announceFurnitureCompatibility();
  f.data.notices=[{notice:"A"},{notice:"C"}];f.bindings.announceFurnitureCompatibility();
  f.data.notices=[];f.bindings.announceFurnitureCompatibility();
  f.data.notices=[{notice:"A"},{notice:"C"}];f.bindings.announceFurnitureCompatibility();
  assert.deepEqual(f.calls,[["notice","A"],["notice","A"],["notice","A"]]);
});

test("optional maps and panels can be absent at setup, then attach dynamically",()=>{
  const f=fixture({minimap:false,fullMap:false,editor:false,trophy:false,cooking:false,seated:true});
  f.bindings.onFurnitureChange(state());assert.deepEqual(names(f),["objects","mapFurniture","map","seating","shop"]);
  f.calls.length=0;Object.assign(f.data,{minimap:true,fullMap:true,editor:true,trophy:true,cooking:true});
  f.bindings.onFurnitureChange(state([{...item,x:1}]));
  assert.deepEqual(names(f),["objects","mapFurniture","map","mini","full","seating","editor","shop","trophy","cook"]);
});

test("signature advances before rendering reentrancy and remains advanced if setObjects throws",()=>{
  const f=fixture();const s=state();
  const old=f.d.personalRoomScene.ownedFurniture.setObjects;
  f.d.personalRoomScene.ownedFurniture.setObjects=objects=>{old(objects);f.bindings.onFurnitureChange(s);throw Error("render-failed");};
  assert.throws(()=>f.bindings.onFurnitureChange(s),/render-failed/);
  assert.deepEqual(names(f),["objects","editor","shop","trophy","cook"]);
  f.calls.length=0;f.bindings.onFurnitureChange(s);
  assert.deepEqual(names(f),["editor","shop","trophy","cook"]);
});

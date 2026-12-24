import test from 'node:test';
import assert from 'node:assert/strict';
import {createSolids} from '../src/anime-canal/solids.js';
import {SEAT_ANCHORS, SeatController} from '../src/seat-anchors.js';
import {createSeatInteraction} from '../src/seat-interaction.js';
import {canOccupy,setAddedObstacles} from '../src/world-collision.js';
import {WALK_SHAPE} from '../src/player-dimensions.js';
const solids=createSolids({getPlayerPosition:()=>({x:40,z:-118,y:WALK_SHAPE.footOffset})});
function fixture(anchor,{room=false}={}){
 let pos={...anchor.position},space='here';
 const localPlayer={getLocalPosition:()=>pos,setLocalPosition:(x,y,z)=>{pos={x,y,z}},setLocalEulerAngles(){}};
 const controller={grounded:true,mounted:false,moving:false};
 let emoteCalls=0; const emotes={cancel(){},request(){emoteCalls++;return true}};
 const seats=new SeatController();
 return {ui:createSeatInteraction({player:localPlayer,controller,emotes,places:{getCurrentPlaceZone:()=>({id:anchor.placeZoneId})},seats,getSpaceId:()=>space,resolveStandPoint:a=>a.standPoint}),seats,emoteCalls:()=>emoteCalls,pos:()=>pos,setSpace:v=>{space=v}};
}
const affected=SEAT_ANCHORS.filter(a=>/^SEAT_library_garden_bench_2_[12]$/.test(a.id));
test('real seat interaction old→anime→old: original old point preserved, new exits collision safe',()=>{
 assert.equal(affected.length,2);
 for(const a of affected){
  const f=fixture(a);
  assert.equal(f.ui.sitDown(a),true);
  assert.equal(f.ui.standUp('explicit'),true);
  assert.deepEqual(f.pos(),a.standPoint);
  assert.equal(f.ui.sitDown(a),true);
  solids.setActive(true);
  try{
   assert.equal(canOccupy(a.standPoint),false);
   assert.equal(f.ui.standUp('explicit'),true);
   assert.equal(f.seats.isSeated,false);
   assert.notDeepEqual(f.pos(),a.standPoint);
   assert.equal(canOccupy(f.pos(),{...WALK_SHAPE,radius:WALK_SHAPE.radius+.1}),true);
  }finally{solids.setActive(false)}
  assert.equal(f.ui.sitDown(a),true);
  assert.equal(f.ui.standUp('explicit'),true);
  assert.deepEqual(f.pos(),a.standPoint);
 }
});
test('all fallback exits blocked: seat and pose retained; changed room/local anchors unchanged',()=>{
 const a=affected[0],f=fixture(a);
 assert.equal(f.ui.sitDown(a),true);
 setAddedObstacles(()=>[{id:'blocked',minX:-100,maxX:100,minZ:-100,maxZ:100,minY:-100,maxY:100}]);
 try{
  assert.equal(f.ui.standUp('explicit'),false);
  assert.equal(f.seats.isSeated,true);
  assert.deepEqual(f.pos(),a.position);
  assert.equal(f.ui.requestEmote('wave',{}),false);
  assert.equal(f.emoteCalls(),0);
  assert.equal(f.seats.isSeated,true);
  f.setSpace('new');
  assert.equal(f.ui.standUp('space'),true);
  assert.equal(f.seats.isSeated,false);
  assert.deepEqual(f.pos(),a.position);
  const room={...a,roomId:'test-room'},r=fixture(room);
  assert.equal(r.ui.sitDown(room),true);
  assert.equal(r.ui.standUp('explicit'),true);
  assert.deepEqual(r.pos(),room.standPoint);
 }finally{setAddedObstacles(null)}
});

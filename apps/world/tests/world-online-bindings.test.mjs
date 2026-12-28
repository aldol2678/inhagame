import test from "node:test";
import assert from "node:assert/strict";
import {createOnlinePresentation,bindWorldOnlineEvents,startPopulationLifecycle,bindPopulationPageHide} from "../src/online/world-online-bindings.js";

test("presentation callbacks are late; feed subscription occurs before teleport subscription", () => {
  const events = [];
  let typing = true, peerId = "u";
  const card = {open:id => events.push(["inspect",id])};
  const chat = {get open(){return typing;},renderFeed: entries => events.push(["feed",entries])};
  const seats = {isSeated:false};
  const presentation = createOnlinePresentation({
    document:{getElementById:id => ({id})}, chatPanel: () => chat, playerCard: () => card, seats
  });
  const avatar = presentation.avatarOptions("app","parent","camera","canvas");
  assert.deepEqual([avatar.app,avatar.parent,avatar.camera,avatar.canvas],["app","parent","camera","canvas"]);
  assert.equal(presentation.hudElement().id,"online-status"); avatar.onInspect("ignored"); typing=false;avatar.onInspect("yes");
  assert.equal(presentation.isSeated(),false);seats.isSeated=true;assert.equal(presentation.isSeated(),true);
  let feed,teleport;
  const online = {chat:{feed:{onChange(cb){events.push(["subscribeFeed"]);feed=cb;cb(["early"]);}}},
    onRemoteTeleport(cb){events.push(["subscribeTeleport"]);teleport=cb;cb("u");}};
  bindWorldOnlineEvents(online,{chatPanel:()=>chat,follow:{notifyTeleport:id=>events.push(["follow",id])},
    accompany:()=>({peerId,end:why=>events.push(["end",why])})});
  feed(["late"]);peerId="different";teleport("u");
  assert.deepEqual(events,[["inspect","yes"],["subscribeFeed"],["feed",["early"]],["subscribeTeleport"],
    ["follow","u"],["end","teleport"],["feed",["late"]],["follow","u"]]);
  assert.throws(()=>bindWorldOnlineEvents({chat:{feed:{onChange(){throw Error("subscription");}}},
    onRemoteTeleport(){assert.fail("later subscription must not run");}},{chatPanel:()=>chat,follow:{},accompany:()=>null}),/subscription/);
});

function populationHarness(mode) {
  const events=[];let heartbeat=null,count=null,callbacks,pulseFinally,pagehide;
  const rooms={insideRoom:false,room:null},lobbyWorld={active:false};
  const status={textContent:""};
  const instance={stop:()=>events.push("count.stop")};
  const presence={update:()=>events.push("summary")};
  const d={
    document:{getElementById(id){events.push(["dom",id]);return status;}},online:()=>({stop:()=>events.push("online.stop")}),
    rooms:()=>rooms,places:{getCurrentPlaceZone:()=>({id:"AREA_TEST"})},lobbyWorld,lobbyPresenceSummary:presence,
    startHeartbeat(cb){events.push("heartbeat.start");callbacks=cb; if(mode==="throw")throw Error("heartbeat");
      if(mode==="sync-revoke")cb.onRevoked();
      return mode==="defer" ? {initialPulse:{finally(fn){events.push("finally");pulseFinally=fn;}}}:null;},
    startCount(cb){events.push("count.start");cb.onChange();return instance;},
    getHeartbeat:()=>heartbeat,setHeartbeat:v=>{events.push("heartbeat.set");heartbeat=v;},
    getCount:()=>count,setCount:v=>{events.push("count.set");count=v;}
  };
  const window={addEventListener(name,fn){events.push(["listener",name]);pagehide=fn;}};
  return {events,status,rooms,lobbyWorld,d,window,get callbacks(){return callbacks;},get pulseFinally(){return pulseFinally;},
    get pagehide(){return pagehide;}};
}
test("population count waits for first pulse, starts once and stops only on non-BFCache pagehide", () => {
  const h=populationHarness("defer");startPopulationLifecycle(h.d);bindPopulationPageHide(h.window,h.d.getCount);
  h.pagehide({persisted:false}); assert.deepEqual(h.events,["heartbeat.start","heartbeat.set","finally",["listener","pagehide"]]);
  h.pulseFinally();h.pulseFinally();
  assert.deepEqual(h.events.slice(4),["count.start","summary","count.set","summary"]);
  h.pagehide({persisted:true});h.pagehide({persisted:false});assert.equal(h.events.at(-1),"count.stop");
  assert.equal(h.events.filter(x=>x==="count.stop").length,1);
  assert.deepEqual(h.callbacks.getSnapshot(),{placeZoneId:"AREA_TEST",space:"campus"});
  h.lobbyWorld.active=true;assert.deepEqual(h.callbacks.getSnapshot(),{placeZoneId:"AREA_TEST",space:"lobby"});
  for(const [room,space] of [["housing_lobby","housing_lobby"],["personal","personal_room"],["club","club_room"]]){
    h.rooms.insideRoom=true;h.rooms.room={type:room};assert.deepEqual(h.callbacks.getSnapshot(),{placeZoneId:null,space});
  }
  h.callbacks.onRevoked();assert.deepEqual(h.events.slice(-2),["online.stop",["dom","online-status"]]);
  assert.equal(h.status.textContent,"관리자가 월드 접속을 종료했습니다. 차단 해제 후 새로고침하세요.");
});
test("early revoke and constructor failure retain registration and fallback order", () => {
  const early=populationHarness("sync-revoke");startPopulationLifecycle(early.d);
  assert.deepEqual(early.events,["heartbeat.start","online.stop",["dom","online-status"],"heartbeat.set","count.start","summary","count.set","summary"]);
  const failed=populationHarness("throw");assert.throws(()=>startPopulationLifecycle(failed.d),/heartbeat/);
  bindPopulationPageHide(failed.window,failed.d.getCount);failed.pagehide({persisted:false});
  assert.deepEqual(failed.events,["heartbeat.start",["listener","pagehide"]]);
});

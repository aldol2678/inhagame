import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { updateWorldContextActions, updateWorldFrameReadbacks } from "../src/runtime/world-frame-readbacks.js";
import { legacyContext, legacyCamera } from "./fixtures/world-frame-readbacks-legacy.mjs";
const pos = {x:12,y:3,z:9};
const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const source = readFileSync(new URL("../src/runtime/world-frame-readbacks.js", import.meta.url), "utf8");
function run(stage, c, old) {
  const log=[], callbacks=[];
  const record = (name, ...args) => { log.push([name, ...args.map(x => JSON.parse(JSON.stringify(x, (k,v) => typeof v === "function" ? "[function]" : v) ?? "null"))]); };
  const fn = (name, result) => (...args) => {
    record(name,...args);
    for (const a of args) if(a && typeof a==="object") for(const v of Object.values(a)) if(typeof v ==="function") callbacks.push(v);
    if(name==="seating.refreshNearby" && c.reenter) mounted = true;
    if(name==="navigation.update" && c.navThrow) throw Error("navigation");
    return result;
  };
  const make = (name, fields) => new Proxy(fields, {get(t,k) { record(name+"."+String(k)); return Reflect.get(t,k);},set(t,k,v) {record(name+"."+String(k)+"=",v);return Reflect.set(t,k,v);} });
  const action=(name, method="contextAction")=>make(name,{[method]:fn(name+"."+method,{id:name})});
  const update=name=>make(name,{update:fn(name+".update")});
  const slot=name=>make(name,{set:fn(name+".set"),setSuspended:fn(name+".setSuspended"),refresh:fn(name+".refresh")});
  let mounted=c.mounted;
  const d={
    building5Combat:action("building5Combat","observe"),combatRuntime:make("combatRuntime",{active:c.combat,snapshot:fn("combatRuntime.snapshot",{placeZoneId:"fallback"})}),
    controller:make("controller",{get mounted(){return mounted},grounded:true,getMountContextAction:fn("controller.getMountContextAction",{label:"mount",trigger:fn("staleTrigger")}),transportAction:fn("controller.transportAction")}),
    seats:make("seats",{isSeated:c.seated}),lobbyWorld:make("lobbyWorld",{active:false}),lobbyTransition:make("lobbyTransition",{active:false}),
    inputFocus:make("inputFocus",{can:fn("inputFocus.can",!c.lock)}),contextActions:slot("contextActions"),accompany:update("accompany"),
    npcTest:make("npcTest",{observePlace:fn("npcTest.observePlace"),getContextAction:fn("npcTest.getContextAction",{label:"npc"})}),
    core15Funnel:make("core15Funnel",{observePlayerEncounter:fn("core15Funnel.observePlayerEncounter")}),getMapSocialMarkers:fn("getMapSocialMarkers",[{x:4,z:1}]),
    seating:make("seating",{refreshNearby:fn("seating.refreshNearby",c.nearSeat?{distance:2}:null)}),
    guestbookInteraction:make("guestbookInteraction",{observe:fn("guestbookInteraction.observe",{id:"guestbook"}),nearby:true}),guestbookWorldLabel:update("guestbookWorldLabel"),
    guestbookPanel:make("guestbookPanel",{open:c.panel}),guestbook:make("guestbook",{available:true}),toggleSeat:fn("toggleSeat"),commissionTrials:update("commissionTrials"),cookingFeature:update("cookingFeature"),
    roomFurnitureFunctions:action("roomFurnitureFunctions"),personalRoomEnvironment:action("personalRoomEnvironment"),dormShop:action("dormShop"),
    backgateTransitPanel:make("backgateTransitPanel",{setOpen:fn("backgateTransitPanel.setOpen")}),backgateTransit:action("backgateTransit","observe"),
    backgateTransitState:fn("backgateTransitState",{offset:2}),biryongStationTransit:action("biryongStationTransit","observe"),
    biryongRealm:make("biryongRealm",{busy:c.lock,inBiryong:c.region}),biryongVillageDialogue:action("biryongVillageDialogue","getContextAction"),
    inkyungDucks:action("inkyungDucks","getContextAction"),fishingPanel:make("fishingPanel",{open:c.panel,setOpen:fn("fishingPanel.setOpen")}),
    fishing:make("fishing",{state:"unavailable",available:false,probe:fn("fishing.probe")}),FISHING_CLIENT_STATE:{UNAVAILABLE:"unavailable"},
    findNearbyFishingSpot:fn("findNearbyFishingSpot",true),fishingContextAction:fn("fishingContextAction",{label:"fishing"}),inkyungWaterPath:action("inkyungWaterPath"),
    biryong:make("biryong",{getContextAction:fn("biryong.getContextAction",{id:"realm"}),applyCamera:fn("biryong.applyCamera")}),
    mcmEventRuntime:action("mcmEventRuntime"),rooms:make("rooms",{currentSpace:c.mcm?"MCM":"CAMPUS",status:fn("rooms.status",{busy:c.lock}),contextAction:fn("rooms.contextAction",{id:"room"})}),
    MCM_2026_ROOM_ID:"MCM",mcmMinigame:action("mcmMinigame"),follow:make("follow",{active:c.follow,stop:fn("follow.stop")}),FOLLOW_CONTEXT_PRIORITY:200,FollowStopReason:{EXPLICIT:"explicit"},
    jeongseokInterior:make("jeongseokInterior",{contextAction:fn("jeongseokInterior.contextAction",{id:"interior"}),update:fn("jeongseokInterior.update")}),
    jeongseokScenes:make("jeongseokScenes",{activeScene:fn("jeongseokScenes.activeScene",update("scene"))}),
    jeongseok:make("jeongseok",{contextAction:fn("jeongseok.contextAction"),npcContextAction:fn("jeongseok.npcContextAction")}),personalRoomInteraction:action("personalRoomInteraction"),
    friendRoomVisit:action("friendRoomVisit"),inkyungDailyNpcs:action("inkyungDailyNpcs","getContextAction"),transportActions:slot("transportActions"),worldActionsSuspended:fn("worldActionsSuspended",c.lock),
    photoMode:make("photoMode",{active:c.photo,applyCamera:fn("photoMode.applyCamera",c.rig)}),character:make("character",{eyeHeight:.8,nameplateHeight:1.1,setCameraOccluded:fn("character.setCameraOccluded")}),photoCamera:make("photoCamera",{distanceTo:fn("photoCamera.distanceTo",c.nearEye?.2:2)}),
    orbit:make("orbit",{apply:fn("orbit.apply"),localVisualOccluded:c.firstPerson,firstPerson:c.firstPerson,yaw:34}),backGateArrival:make("backGateArrival",{applyCamera:fn("backGateArrival.applyCamera")}),backGateArrivalInput:make("backGateArrivalInput",{active:c.arrival}),
    applyDialogueShot:fn("applyDialogueShot"),clearDialogueShot:fn("clearDialogueShot"),profile:make("profile",{update:fn("profile.update")}),navigation:make("navigation",{update:fn("navigation.update")}),navigationSpaceId:fn("navigationSpaceId","CAMPUS"),minimap:update("minimap"),fullMap:update("fullMap"),questHud:update("questHud"),renderNavigationHud:fn("renderNavigationHud"),
    online:make("online",{chat:make("chat",{ownBubble:fn("chat.ownBubble",c.say?"hello":null)})}),
    nameplateEl:make("nameplateEl",{hidden:c.hidden,style:make("nameplateStyle",{left:"12px",top:"99px"})}),localBubble:make("localBubble",{textContent:"old",hidden:false,style:make("bubbleStyle",{left:"",top:""})})
  };
  if(c.absent) for(const k of ["accompany","npcTest","core15Funnel","guestbookInteraction","commissionTrials","biryongStationTransit","biryongVillageDialogue","fishingPanel","biryong","personalRoomInteraction","friendRoomVisit","backGateArrival","navigation","minimap","fullMap","questHud","online"])d[k]=undefined;
  const inside=c.inside||c.region, place=c.place?{id:"place"}:null, dt=.112;
  const warn=console.warn; console.warn=(...args)=>record("warn",args[0],args[1].message);
  try {
    if(old) {
      const script=stage==="context"?legacyContext:legacyCamera.replaceAll("dialogueShot = null","clearDialogueShot()");
      new Function(...Object.keys(d),"dt","pos","inside","inBiryong","place","PHOTO_SUBJECT_CLEARANCE",script)(...Object.values(d),dt,pos,inside,c.region,place,.6);
    } else if(stage==="context")updateWorldContextActions(d,dt,pos,inside,c.region,place); else updateWorldFrameReadbacks(d,dt,pos,inside);
    mounted=!mounted;
    callbacks.forEach(cb=>cb({id:"late"}));
  } finally { console.warn=warn; }
  return log;
}
test("frame context matches verbatim legacy callbacks, arguments, actions, guards and retained activation",()=>{
  for(let i=0;i<512;i++){
    const flags=["inside","region","mounted","seated","combat","lock","nearSeat","follow","absent"], c=Object.fromEntries(flags.map((f,b)=>[f,!!(i&(1<<b))]));
    Object.assign(c,{panel:i%3===0,place:i%5===0,reenter:i%7===0,mcm:i%11===0});
    assert.deepEqual(run("context",c,false),run("context",c,true),JSON.stringify(c));
  }
});
test("camera/HUD matches verbatim legacy camera owner, readback order and error fallback",()=>{
  for(let i=0;i<256;i++){
    const flags=["inside","region","mounted","seated","photo","rig","firstPerson","absent"], c=Object.fromEntries(flags.map((f,b)=>[f,!!(i&(1<<b))]));
    Object.assign(c,{nearEye:i%3===0,arrival:i%5===0,say:i%7===0,hidden:i%11===0,navThrow:i%13===0});
    assert.deepEqual(run("camera",c,false),run("camera",c,true),JSON.stringify(c));
  }
});
test("main retains placement/resume/tour between frame stages and passes live dependency reads",()=>{
  assert.match(main,/updateWorldContextActions\(contextActionDeps, dt, pos, inside, inBiryong, place\);/);
  assert.match(main,/updateWorldFrameReadbacks\(frameReadbackDeps, dt, pos, inside\);/);
  assert.ok(main.indexOf("updateWorldContextActions(contextActionDeps") < main.indexOf("resumeStore.maybeSave({"));
  assert.ok(main.indexOf("resumeStore.maybeSave({") < main.indexOf("updateWorldFrameReadbacks(frameReadbackDeps"));
  assert.match(main,/get online\(\) \{ return online; \}/);
  assert.match(main,/get controller\(\) \{ return controller; \}/);
  assert.doesNotMatch(main,/contextActions.set\("building5-combat"/);
  assert.match(source,/trigger: \(\) => d.controller.transportAction\(\)/);
});

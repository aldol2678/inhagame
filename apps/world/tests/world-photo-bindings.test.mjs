import test from "node:test";
import assert from "node:assert/strict";
import { createWorldPhotoBindings, createWorldPhonePresentationBindings } from "../src/photo/world-photo-bindings.js";
// Frozen original callback source from a314f02c; no account/transport or file calls.
const photoSource = "{    obstacles: () => orbit.indoor ? orbit.indoor.obstacles : orbit.outdoorObstacles,\n    floorHeight: (x, z) => {\n      const ground = controller.space?.groundHeight?.(x, z);\n      return rooms.insideRoom || !overPondWater(x, z) ? ground : Math.max(ground, INKYUNG_WATER_Y);\n    },\n  getState: () => ({\n    world: player.parent !== null && !lobbyWorld.active && !lobbyTransition.active,\n    region: biryongRealm?.inBiryong === true ? \"biryong\" : \"campus\",\n    space: rooms?.currentSpace ?? null,\n    grounded: controller.grounded,\n    mounted: controller.mounted, combat: combatRuntime.active, cinematic: cinematic.active === true,\n    transitioning: rooms?.status().busy === true || biryongRealm?.busy === true,\n    accountId: online?.userId ?? null\n  }),\n  getPointerLocked: () => pointerLock.status().locked,\n  beforeOpen: () => {\n    follow.stop(FollowStopReason.EMOTE);\n    playerAutoMove?.pause(AUTO_MOVE_CANCEL_REASON.INTERACTION);\n    emoteMenu.setOpen(false);\n    emotes.cancel(\"photo-mode\");\n  },\n  requestPose: () => seats.isSeated ? \"seated\" : requestEmote(\"photo_pose\"),\n  cancelPose: () => { if (emotes.active?.id === \"photo_pose\") emotes.cancel(\"photo-mode-close\"); },\n  canUseShortcut: () => inputFocus.can(\"GAMEPLAY_SHORTCUT\"),\n  getMouseLook: () => ({ sensitivity: orbit.mouseSensitivity, invertY: orbit.invertMouseY }),\n  getCaptureContext: () => ({ ...smartphone?.captureContext(), roomStoryTicket: roomPhotoStory?.ticket() }),\n  onCaptured: async (result, context) => {\n    const stored = await smartphone?.capture(result, context) ?? null;\n    roomPhotoStory?.captured(stored, context.roomStoryTicket);\n    return stored;\n  },\n  getAlbumLatest: () => smartphone?.latestPhoto() ?? null,\n  onOpenAlbum: record => smartphone?.openAlbum(record) === true,\npageHide: event => {\n  photoMode.close(\"lifecycle\");\n  if (!event.persisted) { photoModePanel.destroy(); photoInput.destroy(); photoMode.destroy(); }\n}}";
const phoneSource = "{  learningReturn: () => smartphone?.close(),\n  albumViewed: record => roomPhotoStory?.albumViewed(record),\n  getCaptureContext: () => {\n    const p = player.getLocalPosition(), place = places.getCurrentPlaceZone();\n    const room = rooms?.status();\n    return { position: { x: p.x, y: p.y, z: p.z }, mapSourceId: navigationSpaceId(),\n      locationId: room?.insideRoom ? room.roomId : place?.id ?? null,\n      locationName: room?.insideRoom ? (room.roomName || \"실내\") : place?.displayName || \"캠퍼스\",\n      capturedAtWorld: { period: environmentWorldTime.status().period, environmentTime: environmentWorldTime.status().environmentTime,\n        serverNowMs: environmentWorldTime.status().clock.serverNowMs }, weatherId: environment.status().targetWeather };\n  },\n  canOpen: () => !lobbyWorld.active && !lobbyTransition.active && !rooms?.status().busy && !biryongRealm?.busy &&\n    (inputFocus.can(\"WORLD_ACTION\") || inputFocus.snapshot().topOwners.every(id => id === \"hud-menu\")),\n  beforeOpen: () => {\n    playerAutoMove?.pause(AUTO_MOVE_CANCEL_REASON.INTERACTION);\n    hudMenu.setOpen(false, { focus: false }); chatPanel.setOpen(false, { focus: false }); emoteMenu.setOpen(false);\n  },\n  getSocial: () => social, openFriends: () => {\n    if(!social.available)return false;\n    void friendPanel.setOpen(true);\n    return friendPanel.open;\n  },\ndestinationClick: () => {\n  const snapshot = navigation?.getSnapshot();\n  if (snapshot?.status === \"GUIDING\") smartphone?.navigationStarted(snapshot.destination);\n},\npageHide: event => { if (!event.persisted) smartphone?.destroy(); }}";
const original = (source,scope) => new Function("scope","with(scope){return ("+source+");}")(scope);
function fixture(o={}) {
  const events=[];
  const record=(key,result)=>(...args)=>{events.push([key,...args]);return result;};
  const roomStatus={busy:!!o.roomBusy,insideRoom:!!o.inside,roomId:"room",roomName:o.roomName??""};
  const ticket={nonce:"ticket"};
  const saved={id:"saved"};
  const smartphone={captureContext:record("captureContext",{scope:"owner",other:123}),capture:record("capture",Promise.resolve(o.noSave?null:saved)),latestPhoto:record("latestPhoto",{record:saved}),openAlbum:record("openAlbum",!!o.album),close:record("close"),navigationStarted:record("navigationStarted"),destroy:record("phone.destroy")};
  const roomPhotoStory={ticket:record("ticket",ticket),captured:record("captured"),albumViewed:record("albumViewed")};
  const s={
    orbit:{indoor:o.inside?{obstacles:["in"]}:null,outdoorObstacles:["out"],mouseSensitivity:.3,invertMouseY:!!o.invert},
    controller:{space:o.noGround?{}:{groundHeight:record("groundHeight",2)},grounded:!o.air,mounted:!!o.mounted},
    player:{parent:o.noParent?null:{},getLocalPosition:record("position",{x:1,y:2,z:3})},
    rooms:o.noRoom?null:{insideRoom:!!o.inside,currentSpace:"room",status:record("roomStatus",roomStatus)},
    biryongRealm:o.noRegion?null:{inBiryong:!!o.inBiryong,busy:!!o.regionBusy},
    lobbyWorld:{active:!!o.lobby},lobbyTransition:{active:!!o.transition},combatRuntime:{active:!!o.combat},cinematic:{active:!!o.cinematic},
    pointerLock:{status:record("pointerLock",{locked:!!o.locked})},
    follow:{stop:record("follow.stop")},FollowStopReason:{EMOTE:"emote"},
    playerAutoMove:o.noMove?null:{pause:record("pause")},AUTO_MOVE_CANCEL_REASON:{INTERACTION:"interaction"},
    emoteMenu:{setOpen:record("emoteMenu")},emotes:{active:o.pose?{id:"photo_pose"}:null,cancel:record("emotes.cancel")},
    seats:{isSeated:!!o.seated},requestEmote:record("requestEmote","started"),
    inputFocus:{can:record("can",!!o.worldAction),snapshot:record("snapshot",{topOwners:o.owners??["hud-menu"]})},
    overPondWater:record("water",!!o.water),INKYUNG_WATER_Y:5,
    online:o.noAccount?null:{userId:"account"},
    smartphone:o.noPhone?null:smartphone,roomPhotoStory:o.noStory?null:roomPhotoStory,
    places:{getCurrentPlaceZone:record("place",o.noPlace?null:{id:"poi",displayName:"place"})},
    navigationSpaceId:record("space","campus"),
    environmentWorldTime:{status:record("time",{period:"day",environmentTime:42,clock:{serverNowMs:500}})},
    environment:{status:record("weather",{targetWeather:"cloudy"})},
    hudMenu:{setOpen:record("hudMenu")},chatPanel:{setOpen:record("chatPanel")},
    social:{available:!!o.social},friendPanel:{open:!!o.friendOpen,setOpen:record("friendPanel")},
    navigation:o.noNav?null:{getSnapshot:record("navigation",{status:o.guiding?"GUIDING":"IDLE",destination:{id:"target"}})},
    photoMode:{close:record("mode.close"),destroy:record("mode.destroy")},photoModePanel:{destroy:record("panel.destroy")},photoInput:{destroy:record("input.destroy")}
  };
  const d={...s,getAccountId:()=>s.online?.userId??null,stopReason:s.FollowStopReason.EMOTE,pauseReason:s.AUTO_MOVE_CANCEL_REASON.INTERACTION,waterY:s.INKYUNG_WATER_Y};
  for(const key of ["rooms","biryongRealm","playerAutoMove","smartphone","roomPhotoStory","navigation"])d[key]=()=>s[key];
  return {s,d,events,saved,ticket,roomPhotoStory};
}
async function compare(group,key,o,args=[]){
  const ref=fixture(o), candidate=fixture(o);
  const oldResult=await original(group==="photo"?photoSource:phoneSource,ref.s)[key](...args);
  const current=group==="photo"?createWorldPhotoBindings(candidate.d):createWorldPhonePresentationBindings(candidate.d);
  const newResult=await current[key](...args,...(group==="photo" && key==="pageHide"?[candidate.s.photoMode,candidate.s.photoModePanel,candidate.s.photoInput]:[]));
  assert.deepEqual(newResult,oldResult,key);
  assert.deepEqual(candidate.events,ref.events,key);
}
test("photo callback state, focus, water, pose and lifecycle match frozen original",async()=>{
  for(let mask=0;mask<256;mask++){
    const o={inside:!!(mask&1),inBiryong:!!(mask&2),lobby:!!(mask&4),transition:!!(mask&8),air:!!(mask&16),mounted:!!(mask&32),roomBusy:!!(mask&64),regionBusy:!!(mask&128),noAccount:!!(mask&2),noParent:!!(mask&4),cinematic:!!(mask&8),combat:!!(mask&16)};
    await compare("photo","getState",o);
    await compare("photo","obstacles",o);
    await compare("photo","floorHeight",{...o,noGround:!!(mask&4),water:!!(mask&2)},[1,2]);
  }
  for(let mask=0;mask<16;mask++){
    const o={seated:!!(mask&1),pose:!!(mask&2),worldAction:!!(mask&4),noMove:!!(mask&8),locked:!!(mask&1),invert:!!(mask&2)};
    for(const key of ["getPointerLocked","beforeOpen","requestPose","cancelPose","canUseShortcut","getMouseLook"]) await compare("photo",key,o);
  }
  for(const persisted of [true,false])await compare("photo","pageHide",{},[{persisted}]);
});
test("photo capture and async room story handoff preserve metadata and outcome",async()=>{
  for(let mask=0;mask<16;mask++){
    const o={noStory:!!(mask&1),noPhone:!!(mask&2),noSave:!!(mask&4),album:!!(mask&8)};
    await compare("photo","getCaptureContext",o);
    await compare("photo","onCaptured",o,[{blob:"fixture"},{roomStoryTicket:{nonce:"ticket"},scope:"owner"}]);
    await compare("photo","getAlbumLatest",o);
    await compare("photo","onOpenAlbum",o,[{id:"saved"}]);
  }
  // Story getter must resolve again after awaited storage, not hold the old room/account object.
  for(const legacy of [true,false]){
    const f=fixture();let complete;
    f.s.smartphone.capture=()=>new Promise(resolve=>{complete=resolve;});
    const cb=legacy?original(photoSource,f.s):createWorldPhotoBindings(f.d);
    const pending=cb.onCaptured({}, {roomStoryTicket:f.ticket});
    const replacement=[]; f.s.roomPhotoStory={captured:(...args)=>replacement.push(args)};
    complete(f.saved);assert.equal(await pending,f.saved);assert.deepEqual(replacement,[[f.saved,f.ticket]]);
    assert.equal(f.events.some(([key])=>key==="captured"),false);
  }
});
test("phone presentation gates, world-time capture metadata and lifecycle match frozen original",async()=>{
  for(let mask=0;mask<128;mask++){
    const o={inside:!!(mask&1),lobby:!!(mask&2),transition:!!(mask&4),roomBusy:!!(mask&8),regionBusy:!!(mask&16),worldAction:!!(mask&32),noRoom:!!(mask&64),noPlace:!!(mask&32),owners:mask&1?["other"]:mask&2?[]:["hud-menu"]};
    await compare("phone","canOpen",o);await compare("phone","getCaptureContext",o);
  }
  for(let mask=0;mask<16;mask++){
    const o={noPhone:!!(mask&1),noStory:!!(mask&2),social:!!(mask&4),friendOpen:!!(mask&8),noMove:!!(mask&2),noNav:!!(mask&4),guiding:!!(mask&8)};
    for(const key of ["learningReturn","beforeOpen","openFriends","destinationClick"])await compare("phone",key,o);
    await compare("phone","albumViewed",o,[{id:"saved"}]);
    await compare("phone","pageHide",o,[{persisted:!!(mask&4)}]);
  }
});

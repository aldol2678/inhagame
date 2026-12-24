import test from "node:test";
import assert from "node:assert/strict";
import {createWorldRegionBindings, bindBiryongVisualLifecycle} from "../src/rooms/world-region-bindings.js";

function fixture() {
  const calls=[]; const rec = name => (...args) => calls.push([name,...args]);
  let cancelCallback=null; let visible=false;
  const overlay={hide:rec("overlay.hide"),isVisible(){calls.push(["overlay.visible"]);return visible;},
    show({onCancel}){calls.push(["overlay.show"]);cancelCallback=onCancel;},stage:rec("overlay.stage")};
  const late={personalRoomInteraction:{cancelOpen:rec("cancelOpen")},rooms:{cancelPending:rec("cancelPending")},
    playerAutoMove:{pause:rec("autoMove.pause")},fullMap:{close:rec("map.close")},
    cookingFeature:{reset:rec("cooking.reset")},trophyDisplayPanel:{close:rec("trophy.close")},
    furnitureEditor:{forceClose:rec("furniture.close")},biryongRealm:{cancelResume:rec("realm.cancelResume"),dispose:rec("realm.dispose")},
    biryongVillageDialogue:{close:rec("dialogue.close"),destroy:rec("dialogue.destroy")},
    biryongVillageNpcs:{destroy:rec("npcs.destroy")}};
  const dataset={}; const zoneEl={textContent:"initial"};
  const d={roomTransitionInput:{acquire:rec("room.acquire"),release:rec("room.release")},
    biryongRegionTransitionInput:{acquire:rec("region.acquire"),release:rec("region.release")},roomLoadingOverlay:overlay,
    showWorldStatus:rec("status"),dormShop:()=>({cancel:rec("dorm.cancel"),destroy:rec("dorm.destroy")}),
    unbindDormShopAccount:rec("unbind.account"),unbindDormShopFocus:rec("unbind.focus"),
    dormShopVendor:()=>({destroy:rec("vendor.destroy")}),backgateTransitPanel:()=>({setOpen:rec("backgate.setOpen")}),
    zoneEl,bodyDataset:()=>dataset,biryongPerformance:()=>({suspend:rec("performance.suspend")}),
    biryongRelationships:()=>({refresh:rec("relationships.refresh")}),playerCard:()=>({close:rec("card.close")})};
  for (const name of Object.keys(late)) d[name]=()=>late[name];
  for (const name of ["emoteMenu","chatPanel","guestbookPanel","shopPanel","inventoryPanel","mobilityBook","wardrobePanel",
    "dailyQuizPanel","attendancePanel","lifeSkillBookPanel","fishingPanel","questJournal"]) d[name]=()=>({setOpen:rec(name)});
  return {calls,late,d,bindings:createWorldRegionBindings(d),zoneEl,dataset,setVisible:v=>visible=v,cancel:()=>cancelCallback?.()};
}
const shared=[["cooking.reset"],["trophy.close",{restoreFocus:false}],["furniture.close"],["emoteMenu",false],
  ["chatPanel",false,{focus:false}],["card.close"],["guestbookPanel",false],["shopPanel",false],
  ["inventoryPanel",false],["mobilityBook",false],["wardrobePanel",false],["dailyQuizPanel",false],
  ["attendancePanel",false],["lifeSkillBookPanel",false],["fishingPanel",false],["questJournal",false]];

test("room and Biryong preambles and shared peer closure preserve exact order",()=>{
  const {bindings:b,calls}=fixture();
  b.roomClosePanels();assert.deepEqual(calls,[["dorm.cancel"],...shared]);
  calls.length=0;
  b.biryongClosePanels();assert.deepEqual(calls,[["autoMove.pause","transport"],["backgate.setOpen",false,{restoreFocus:false}],["map.close"],...shared]);
});
test("door cancellation happens before system lock and errors are not swallowed",()=>{
  const {bindings:b,calls,late}=fixture();
  b.roomBusy(true);b.roomBusy(false);b.biryongBusy(true);b.biryongBusy(false);
  assert.deepEqual(calls,[["cancelOpen"],["room.acquire"],["room.release"],["region.acquire"],["region.release"]]);
  calls.length=0;late.personalRoomInteraction.cancelOpen=()=>{throw Error("lookup failed")};
  assert.throws(()=>b.roomBusy(true),/lookup failed/);assert.deepEqual(calls,[]);
});
test("loading overlay does not reopen visible overlay; late cancel resolves current room controller",()=>{
  const f=fixture();const {calls,bindings:b,late}=f;
  b.roomPreparationChange({active:true,text:"furniture"});
  assert.deepEqual(calls,[["overlay.visible"],["overlay.show"],["overlay.stage","저장된 가구 배치 확인 중"]]);
  late.rooms={cancelPending(){calls.push(["newCancel"]);return 7}};
  assert.equal(f.cancel(),7);
  f.setVisible(true);calls.length=0;b.roomPreparationChange({active:true,text:"visuals"});
  b.roomPreparationChange({active:true,text:"other"});b.roomPreparationChange({active:false});
  assert.deepEqual(calls,[["overlay.visible"],["overlay.stage","방과 가구 모습 준비 중"],["overlay.visible"],["overlay.stage","other"],["overlay.hide"]]);
});
test("world marking and error feedback are region-specific",()=>{
  const {calls,bindings:b,dataset,zoneEl}=fixture();
  b.markSpace("room");assert.equal(dataset.space,"room");b.markSpace(null);assert.equal("space" in dataset,false);
  b.markRegion("BIRYONG_REALM");assert.deepEqual(calls,[["performance.suspend"],["map.close"]]);assert.equal(dataset.worldRegion,"BIRYONG_REALM");
  b.setLocationLabel("home");assert.equal(b.getLocationLabel(),"home");assert.equal(zoneEl.textContent,"home");
  calls.length=0;b.roomError({recovered:true});b.roomError({recovered:false});b.biryongError({recovered:true});b.biryongError({recovered:false});
  assert.deepEqual(calls,[["status","방을 전환하지 못했어요. 이전 위치에서 다시 시도해 주세요."],["status","방 전환을 복구하지 못했어요. 새로고침해 주세요."],
    ["status","지역 이동을 완료하지 못해 원래 위치로 돌아왔어요. 다시 시도해 주세요."],["status","지역 이동을 복구하지 못했어요. 새로고침해 주세요."]]);
});
test("regional changes and BFCache retain graph, nonpersisted exit tears it down in order",()=>{
 const {bindings:b,calls}=fixture();b.biryongChange({inBiryong:true});b.biryongChange({inBiryong:false});b.roomPageHide();
 b.biryongPageHide({persisted:true});b.dormShopPageHide({persisted:true});
 assert.deepEqual(calls,[["relationships.refresh","region-enter"],["dialogue.close"],["cancelOpen"],["cancelPending"],["realm.cancelResume"],["dorm.cancel"]]);
 calls.length=0;b.biryongPageHide({persisted:false});b.dormShopPageHide({persisted:false});
 assert.deepEqual(calls,[["realm.cancelResume"],["realm.dispose"],["dialogue.destroy"],["npcs.destroy"],["dorm.cancel"],["unbind.account"],["unbind.focus"],["dorm.destroy"],["vendor.destroy"]]);
});
test("optional late modules may be absent; ready modules still close",()=>{
 const {bindings:b,calls,late,d}=fixture();
 for(const name of Object.keys(late))late[name]=null;
 for(const name of ["lifeSkillBookPanel","fishingPanel","questJournal"])d[name]=()=>null;
 b.roomPageHide();b.biryongPageHide({persisted:false});b.biryongClosePanels();
 const missing=new Set(["cooking.reset","trophy.close","furniture.close","lifeSkillBookPanel","fishingPanel","questJournal"]);
 assert.deepEqual(calls,[["backgate.setOpen",false,{restoreFocus:false}],...shared.filter(([name])=>!missing.has(name))]);
});
test("visual lab BFCache suspends; nonpersisted destroy removes each original listener once",()=>{
 const calls=[];let appDestroy, pageHide;
 const rec=name=>(...args)=>calls.push([name,...args]);
 const density=()=>{},lighting=()=>{},atmosphere=()=>{},perf=()=>{},suspend=()=>{};
 bindBiryongVisualLifecycle({app:{off:rec("off"),once(name,cb){assert.equal(name,"destroy");appDestroy=cb}},
 document:{removeEventListener:rec("remove")},window:{addEventListener(name,cb){assert.equal(name,"pagehide");pageHide=cb}},
 updateBiryongDensity:density,updateBiryongLighting:lighting,updateBiryongAtmosphere:atmosphere,
 updateBiryongPerformance:perf,suspendBiryongPerformance:suspend,
 biryongAtmosphere:{destroy:rec("atmosphere")},biryongVisualLighting:{destroy:rec("lighting")},
 biryongRealmScene:{environmentDensity:{destroy:rec("density")}},biryongPerformance:{suspend:rec("suspend"),reset:rec("reset")}});
 pageHide({persisted:true});assert.deepEqual(calls,[["suspend"]]);
 calls.length=0;pageHide({persisted:false});appDestroy();
 assert.deepEqual(calls,[["suspend"],["off","update",density],["off","update",lighting],["off","update",atmosphere],
 ["off","postrender",perf],["remove","visibilitychange",suspend],["atmosphere"],["lighting"],["density"],["reset"]]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { createWorldCommercePanelBindings } from "../src/inventory/world-commerce-panel-bindings.js";

// Frozen callback source from base 0e99c38; compares exact return values and call sequences.
// No browser, transport, storage, or real purchase is invoked.
const original = {
  "knownPois": "() => rooms?.insideRoom || biryongRealm?.inBiryong || lobbyWorld.active || lobbyTransition.active\n    ? [] : campusMapDataSource?.poiRegistry?.().list({ surface: \"FULL_MAP\" }) ?? []",
  "acquisitionLocation": "({ poiId }) => {\n    // Revalidate discovery at click time. Only show the existing campus map: no teleport,\n    // purchase or automatic movement. Other regions retain their current map provider.\n    const poi = campusMapDataSource?.poiRegistry?.().get(poiId);\n    if (!fullMap || rooms?.insideRoom || biryongRealm?.inBiryong || lobbyWorld.active || lobbyTransition.active ||\n        !poi?.visible || !poi.validPosition || poi.discoveryState !== \"DISCOVERED\" ||\n        ![\"AVAILABLE\", \"NEW\"].includes(poi.gateState)) {\n      showWorldStatus(\"캠퍼스에서 발견한 판매처의 지도 위치를 확인할 수 있어요.\");\n      return false;\n    }\n    inventoryPanel.setOpen(false);\n    fullMap.open();\n    fullMap.selectPoi(poi);\n    fullMap.centerOnPoint(poi);\n    return true;\n  }",
  "inventoryOpen": "(open) => {\n    inventoryButton?.setAttribute(\"aria-expanded\", String(open));\n    if (open) {\n      inventoryInput.acquire();\n      questJournal?.setOpen(false);\n      shopPanel.setOpen(false);\n      mobilityBook.setOpen(false);\n      wardrobePanel.setOpen(false);\n      dailyQuizPanel.setOpen(false);\n      attendancePanel.setOpen(false); lifeSkillBookPanel?.setOpen(false); fishingPanel?.setOpen(false);\n      emoteMenu.setOpen(false);\n      chatPanel.setOpen(false, { focus: false });\n      playerCard.close();\n      void guestbookPanel.setOpen(false);\n      return;\n    }\n    inventoryInput.release();\n  }",
  "shopChange": "() => {\n  const changed = inventoryAcquisition.setScope({ accountId: shop.accountId,\n    capabilityMode: shop.mode, capabilityChecking: shop.capabilityChecking });\n  if (changed && inventoryPanel.open) void inventoryAcquisition.refresh();\n}",
  "purchase": "() => {\n    const inventoryRead = inventory.refresh(\"purchase\");\n    void loadout.refresh(\"purchase\");\n    return inventoryRead;\n  }",
  "shopOpen": "(open) => {\n    if (open) {\n      shopInput.acquire();\n      questJournal?.setOpen(false);\n      inventoryPanel.setOpen(false);\n      mobilityBook.setOpen(false);\n      wardrobePanel.setOpen(false);\n      dailyQuizPanel.setOpen(false);\n      attendancePanel.setOpen(false); lifeSkillBookPanel?.setOpen(false); fishingPanel?.setOpen(false);\n      emoteMenu.setOpen(false);\n      chatPanel.setOpen(false, { focus: false });\n      playerCard.close();\n      void guestbookPanel.setOpen(false);\n      return;\n    }\n    activeShopAccess = null;\n    shopInput.release();\n    if (shop.shopId === \"shop.dorm_furniture\") refreshDormShopAction();\n  }",
  "dormDialogueOpen": "open => {\n    if (open) dormShopDialogueInput.acquire();\n    else {\n      dormShopDialogueInput.release();\n      // The shared HUD slot was hidden while dialogue owned input. Revalidate it synchronously\n      // before the greeting/shop restore focus, rather than focusing a hidden previous trigger.\n      refreshDormShopAction();\n    }\n  }",
  "wardrobeChange": "(result) => { if (result.outcome === \"REFUSED\") void inventory.refresh(\"wardrobe\"); }",
  "wardrobeOpen": "(open) => {\n    wardrobeButton?.setAttribute(\"aria-expanded\", String(open));\n    if (open) {\n      wardrobeInput.acquire();\n      questJournal?.setOpen(false);\n      shopPanel.setOpen(false);\n      inventoryPanel.setOpen(false);\n      mobilityBook.setOpen(false);\n      dailyQuizPanel.setOpen(false);\n      attendancePanel.setOpen(false); lifeSkillBookPanel?.setOpen(false); fishingPanel?.setOpen(false);\n      emoteMenu.setOpen(false);\n      chatPanel.setOpen(false, { focus: false });\n      playerCard.close();\n      void guestbookPanel.setOpen(false);\n      return;\n    }\n    wardrobeInput.release();\n  }",
  "mobilitySummon": "(definition) => {\n    if (rooms?.insideRoom || lobbyWorld.active || lobbyTransition.active || controller.mounted) {\n      showWorldStatus(\"지금은 탈것을 소환할 수 없어요\");\n      return false;\n    }\n    if (definition.primaryAction !== \"SUMMON_TEST\") return false;\n    mobilityBook.setOpen(false); // Release the blocking UI owner before the controller checks input.\n    const summonActions = {\n      [CAMPUS_KICKBOARD_ID]: () => controller.summonKickboardInstant(),\n      [CAMPUS_KART_ID]: () => controller.summonKartNearby(),\n      [DUCK_BOAT_ID]: () => controller.summonDuckBoat(),\n      [CAMPUS_BALLOON_ID]: () => controller.summonBalloonNearPlayer(),\n      \"mount.campus_helicopter.prototype\": () => controller.summonHelicopterWithPadFallback()\n    };\n    const summoned = summonActions[definition.mountId]?.() ?? false;\n    const placement = controller.lastSummonPlacement;\n    const meters = placement?.mountId === definition.mountId && Number.isFinite(placement.distance)\n      ? Math.max(1, Math.round(worldToMeters(placement.distance))) : null;\n    let successMessage = `${definition.emoji} 주변 안전한 곳에 ${definition.displayName} 소환 완료`;\n    if (definition.mountId === CAMPUS_KICKBOARD_ID) successMessage = \"🛴 전동 킥보드를 꺼내 바로 탑승했어요.\";\n    else if (definition.mountId === CAMPUS_KART_ID) successMessage = meters\n      ? `🛺 캠퍼스 카트를 호출했어요. 약 ${meters}m 거리에 배치했습니다.`\n      : \"🛺 캠퍼스 카트를 가까운 안전 지점에 배치했어요.\";\n    else if (definition.mountId === \"mount.campus_helicopter.prototype\") successMessage = placement?.mode === \"PAD\"\n      ? `🚁 주변 착륙 공간이 부족해 ${placement.label ?? \"안전 패드\"}에 배치했어요${meters ? ` · 약 ${meters}m` : \"\"}.`\n      : `🚁 가까운 착륙 가능 지점에 헬리콥터를 배치했어요${meters ? ` · 약 ${meters}m` : \"\"}.`;\n    let failureMessage = \"주변에 탈것을 놓을 안전한 공간이 없어요\";\n    if (definition.mountId === CAMPUS_KICKBOARD_ID) failureMessage = \"🛴 실외의 마른 지상에 서 있을 때 바로 탈 수 있어요.\";\n    else if (definition.mountId === CAMPUS_KART_ID) failureMessage = \"🛺 주변 약 50m 안에서 카트를 놓을 수 있는 평탄한 공간을 찾지 못했어요.\";\n    else if (definition.mountId === \"mount.campus_helicopter.prototype\") failureMessage = \"🚁 주변 착륙지와 대운동장 안전 패드를 모두 사용할 수 없어요.\";\n    else if (definition.mountId === DUCK_BOAT_ID) failureMessage = \"인경호 남쪽 선착장 가까이에서 이용해 주세요.\";\n    showWorldStatus(summoned ? successMessage : failureMessage);\n    return summoned;\n  }",
  "mobilityLocate": "(definition) => {\n    if(definition.mobilityId===\"transit.campus_shuttle\"){showWorldStatus(\"🚌 정문 승강장의 파란 표식에서 셔틀을 기다려 주세요. 정차 중에 탑승할 수 있어요.\");return true;}\n    if (definition.primaryAction !== \"LOCATE_TEST\") return false;\n    showWorldStatus(\"🚲 자전거는 현재 정문 실험 위치에서 테스트할 수 있어요\");\n    return true;\n  }",
  "mobilityOpen": "(open) => {\n    mobilityBookButton?.setAttribute(\"aria-expanded\", String(open));\n    if (open) {\n      mobilityBookInput.acquire();\n      questJournal?.setOpen(false);\n      shopPanel.setOpen(false);\n      inventoryPanel.setOpen(false);\n      wardrobePanel.setOpen(false);\n      dailyQuizPanel.setOpen(false);\n      attendancePanel.setOpen(false); lifeSkillBookPanel?.setOpen(false); fishingPanel?.setOpen(false);\n      emoteMenu.setOpen(false);\n      chatPanel.setOpen(false, { focus: false });\n      playerCard.close();\n      void guestbookPanel.setOpen(false);\n      return;\n    }\n    mobilityBookInput.release();\n  }"
};
function fixture(options) {
  const events = [];
  const record = (name, value) => (...args) => { events.push([name, ...args]); return value; };
  const buttons = ["inventoryButton", "wardrobeButton", "mobilityBookButton"];
  const peers = ["inventoryPanel","shopPanel","mobilityBook","wardrobePanel","dailyQuizPanel","attendancePanel","questJournal","lifeSkillBookPanel","fishingPanel","emoteMenu","chatPanel","guestbookPanel"];
  const context = {};
  for (const key of buttons) context[key] = options.noButton ? null : { setAttribute: record(key) };
  for (const key of peers) context[key] = options.noOptional && ["questJournal","lifeSkillBookPanel","fishingPanel"].includes(key) ? null : { setOpen: record(key), open: options.inventoryOpen ?? false };
  for (const key of ["inventoryInput","shopInput","wardrobeInput","mobilityBookInput","dormShopDialogueInput"]) context[key] = { acquire: record(key+".acquire"), release: record(key+".release") };
  const poi = options.noPoi ? null : { visible: true, validPosition: true, discoveryState:"DISCOVERED", gateState:"AVAILABLE", ...options.poi };
  const receipt = { source: "inventory authority" };
  Object.assign(context, {
    rooms: options.noRooms ? null : { insideRoom: !!options.inside },
    biryongRealm: { inBiryong: !!options.biryong },
    lobbyWorld:{active:!!options.lobby}, lobbyTransition:{active:!!options.transition},
    campusMapDataSource: options.noRegistry ? null : {poiRegistry: () => ({ get: record("getPoi",poi), list: record("listPoi",poi ? [poi] : []) })},
    fullMap: options.noMap ? null : {open:record("map.open"), selectPoi:record("map.select"), centerOnPoint:record("map.center")},
    playerCard:{close:record("playerCard.close")}, showWorldStatus:record("status"), refreshDormShopAction:record("dorm.refresh"),
    shop: {accountId: options.account ?? null, mode:"test", capabilityChecking:!!options.checking, shopId:options.shopId ?? "shop.dorm_furniture"},
    inventoryAcquisition:{setScope:record("acquisition.scope",!!options.changed),refresh:record("acquisition.refresh")},
    inventory:{refresh:record("inventory.refresh",receipt)}, loadout:{refresh:record("loadout.refresh")},
    controller:{mounted:!!options.mounted,lastSummonPlacement:options.placement ?? null,
      summonKickboardInstant:record("kickboard",!!options.summoned),summonKartNearby:record("kart",!!options.summoned),
      summonDuckBoat:record("boat",!!options.summoned),summonBalloonNearPlayer:record("balloon",!!options.summoned),
      summonHelicopterWithPadFallback:record("helicopter",!!options.summoned)},
    CAMPUS_KICKBOARD_ID:"kickboard", CAMPUS_KART_ID:"kart", DUCK_BOAT_ID:"boat", CAMPUS_BALLOON_ID:"balloon",
    worldToMeters: x=>x*2,
    get activeShopAccess(){return "access";}, set activeShopAccess(value){events.push(["clearAccess",value]);}
  });
  const d = {...context, clearActiveShopAccess:()=>{context.activeShopAccess=null;}};
  for (const key of [...peers,"rooms","biryongRealm","campusMapDataSource","fullMap","playerCard"]) d[key] = ()=>context[key];
  return {context,d,events,receipt};
}
function compare(name, options, ...args) {
  const base = fixture(options), current = fixture(options);
  // Dynamic compilation only of the frozen source above; lexical identifiers are resolved in the fixture.
  const callback = new Function("scope", "with(scope){ return ("+original[name]+"); }")(base.context);
  const buttons = {inventoryOpen:"inventoryButton",wardrobeOpen:"wardrobeButton",mobilityOpen:"mobilityBookButton"};
  const reference=callback(...args);
  const candidate=createWorldCommercePanelBindings(current.d)[name](...(buttons[name] ? [current.context[buttons[name]],...args] : args));
  assert.deepEqual(candidate,reference);
  if(name==="purchase") assert.equal(candidate,current.receipt);
  assert.deepEqual(current.events,base.events, name+JSON.stringify(options));
}
test("commerce modal focus / readback callbacks match frozen legacy source",()=>{
  for(const name of ["inventoryOpen","shopOpen","wardrobeOpen","mobilityOpen","dormDialogueOpen"])
    for(const open of [false,true]) for(const noOptional of [false,true]) for(const noButton of [false,true]) for(const shopId of ["shop.dorm_furniture","shop.other"])
      compare(name,{noOptional,noButton,shopId},open);
  for(const changed of [false,true]) for(const inventoryOpen of [false,true]) for(const checking of [false,true])
    compare("shopChange",{changed,inventoryOpen,checking,account:"fixture"});
  compare("purchase",{});
  for(const outcome of ["REFUSED","SUCCESS","UNAVAILABLE"]) compare("wardrobeChange",{}, {outcome});
});
test("acquisition map revalidates current world and discovery exactly",()=>{
  for(const flags of Array.from({length:128},(_,i)=>i)){
    const opt={inside:!!(flags&1),biryong:!!(flags&2),lobby:!!(flags&4),transition:!!(flags&8),noMap:!!(flags&16),noRegistry:!!(flags&32),noPoi:!!(flags&64)};
    compare("knownPois",opt);
    for(const poi of [{},{visible:false},{validPosition:false},{discoveryState:"HIDDEN"},{gateState:"BLOCKED"},{gateState:"NEW"}]) compare("acquisitionLocation",{...opt,poi},{poiId:"fixture"});
  }
});
test("mobility action routing and exact status text match frozen legacy source",()=>{
  for(const mountId of ["kickboard","kart","boat","balloon","mount.campus_helicopter.prototype","unknown"])
    for(const primaryAction of ["SUMMON_TEST","LOCATE_TEST"])
      for(const summoned of [false,true]) for(const placement of [null,{mountId,distance:0,mode:"PAD"},{mountId,distance:12,mode:"PAD",label:"fixture"},{mountId,distance:NaN,mode:"GROUND"},{mountId:"other",distance:12,mode:"GROUND"}])
        for(const restrictions of [{},{inside:true},{lobby:true},{transition:true},{mounted:true}]) compare("mobilitySummon",{summoned,placement,...restrictions},{mountId,primaryAction,mobilityId:"test",emoji:"!",displayName:"fixture"});
  for(const mobilityId of ["transit.campus_shuttle","bike"]) for(const primaryAction of ["LOCATE_TEST","SUMMON_TEST"]) compare("mobilityLocate",{},{mobilityId,primaryAction});
});

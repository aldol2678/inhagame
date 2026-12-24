import { INPUT_FOCUS_POLICY } from "./input-focus-manager.js";
import { createInputFocusOwner } from "./input-focus-owner.js";

// Build owner handles in their original order. No claims are acquired here.
export function createWorldInputOwners(inputFocus) {
  const hudMenuInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "hud-menu", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const keyboardHelpInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "keyboard-help", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const fullMapInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "full-map", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const shopInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "shop", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const dormShopDialogueInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "dorm-shop-dialogue", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const backgateTransitInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "backgate-transit", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const biryongRegionTransitionInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "biryong-region-transition", policy: INPUT_FOCUS_POLICY.SYSTEM_LOCK
  });
  const furnitureInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "room-furniture", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const cookingInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "room-cooking", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const trophyDisplayInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "room-trophy-display", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const inventoryInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "inventory", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const mobilityBookInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "mobility-book", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const wardrobeInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "wardrobe", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const dailyQuizInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "daily-quiz", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const attendanceInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "attendance", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const lifeSkillBookInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "life-skill-book", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const fishingInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "fishing", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const questJournalInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "quest-journal", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const inkyungDailyInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "inkyung-daily-dialogue", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const npcDialogueInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "npc-dialogue", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const mcmDialogueInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "mcm-dialogue", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const biryongScriptedInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "biryong-scripted", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const lobbyWorldInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "lobby-world", policy: INPUT_FOCUS_POLICY.SYSTEM_LOCK
  });
  const lobbyTransitionInput = createInputFocusOwner({
    manager: inputFocus,
    ownerId: "lobby-transition",
    // Entry is still a SYSTEM_LOCK, but it outranks the lobby's own lock and keeps
    // desktop Pointer Lock alive while the fade/camera blend runs.
    policy: Object.freeze({
      ...INPUT_FOCUS_POLICY.SYSTEM_LOCK,
      priority: INPUT_FOCUS_POLICY.SYSTEM_LOCK.priority + 10,
      cursor: "HIDDEN",
      pointerLockDesired: true
    })
  });
  const profileInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "profile", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const viewSettingsInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "view-settings", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const friendPanelInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "friend-panel", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const nearbyPanelInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "nearby-panel", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const playerCardInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "player-card", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const guestbookInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "guestbook", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  const roomTransitionInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "room-transition", policy: INPUT_FOCUS_POLICY.SYSTEM_LOCK
  });
  const backGateArrivalInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "back-gate-arrival", policy: INPUT_FOCUS_POLICY.SYSTEM_LOCK
  });
  const mcmEventInfoInput = createInputFocusOwner({
    manager: inputFocus, ownerId: "mcm-event-info", policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
  return {
    hudMenuInput, keyboardHelpInput, fullMapInput, shopInput,
    dormShopDialogueInput, backgateTransitInput, biryongRegionTransitionInput, furnitureInput,
    cookingInput, trophyDisplayInput, inventoryInput, mobilityBookInput,
    wardrobeInput, dailyQuizInput, attendanceInput, lifeSkillBookInput,
    fishingInput, questJournalInput, inkyungDailyInput, npcDialogueInput,
    mcmDialogueInput, biryongScriptedInput, lobbyWorldInput, lobbyTransitionInput,
    profileInput, viewSettingsInput, friendPanelInput, nearbyPanelInput,
    playerCardInput, guestbookInput, roomTransitionInput, backGateArrivalInput,
    mcmEventInfoInput
  };
}

// Preserve the point of construction for late-initialized feature owners.
export function createCommissionTrialInput(inputFocus) {
  return createInputFocusOwner({ manager: inputFocus, ownerId: "commission-trial", policy: INPUT_FOCUS_POLICY.BLOCKING_UI });
}

export function createWaterPathInput(inputFocus, INKYUNG_WATER_PATH_OWNER_ID) {
  return createInputFocusOwner({
    manager: inputFocus, ownerId: INKYUNG_WATER_PATH_OWNER_ID, policy: INPUT_FOCUS_POLICY.BLOCKING_UI
  });
}

export function createJeongseokRecoveryInput(inputFocus) {
  return createInputFocusOwner({
    manager: inputFocus, ownerId: "jeongseok-recovery", policy: INPUT_FOCUS_POLICY.SYSTEM_LOCK
  });
}

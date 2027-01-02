// Puts the life loop into the running World: gather, work, craft, place, and build together as a rehearsal.
//
// main.js imports this file only for the trial (?life=loop on a preview host); without that nothing of it
// is fetched. Without an account all of it happens on this device and no request leaves the page. Who is signed in
// plays in the account's own ledger on the server, through life-loop-account.js alone; the coins and the inventory
// of the account are never written here, only read again after the server has changed them. Of the account's room it
// only looks at the furniture the World shows there already, so that nothing is put on top of it.
import { requestSound } from "../audio/sound-pack.js";
import { INPUT_FOCUS_POLICY } from "../input/input-focus-manager.js";
import { createInputFocusOwner } from "../input/input-focus-owner.js";
import { MOUNT_SHAPE, PLAYER_ORIGIN_Y, WALK_SHAPE } from "../player-dimensions.js";
import { journalName } from "../ui/campus-journal.js";
import { createBagView } from "./bag-view.js";
import { createBuyerView } from "./buyer-view.js";
import { createCraftedPlacement } from "./crafted-placement.js";
import { createCraftedPreview } from "./crafted-preview.js";
import { createCraftedRoomLayer } from "./crafted-room-layer.js";
import { createGrowthPage } from "./growth-view.js";
import { GUEST_DOOR_ACTION_ID, guestRoomDoor } from "./guest-room-door.js";
import { createHarvestTool } from "./harvest-tool.js";
import { createHoldInput } from "./hold-input.js";
import { createLifeSenior } from "./life-senior.js";
import { createLifeLoopAccount } from "./life-loop-account.js";
import { LIFE_ITEM, LIFE_ITEM_BY_ID } from "./life-loop-catalog.js";
import { createLifeLoopChip } from "./life-loop-chip.js";
import { createLifeLoopGathering, nearestNode } from "./life-loop-gathering.js";
import { createLifeLoopLedger, LIFE_KEPT } from "./life-loop-ledger.js";
import { createLifeLoopMarks } from "./life-loop-marks.js";
import { createLifeLoopPanel, LIFE_PANEL_OWNER_ID } from "./life-loop-panel.js";
import { LIFE_BUYER, LIFE_PROJECT_BOARD, LIFE_SENIOR, LIFE_STALL, LIFE_WORKBENCH, pushedOffSenior, pushedOutOfProps } from "./life-loop-places.js";
import { coinsLeft, LIFE_STEP, projectProgress, step as lifeStep } from "./life-loop-progress.js";
import { createLifeLoopStore } from "./life-loop-store.js";
import { claimLifeLoopSession, LIFE_LOOP_SESSION_NOTICE } from "./life-loop-session.js";
import { placeOfStep, wayTo } from "./life-loop-way.js";
import { createLifeLoopWorldView } from "./life-loop-world-view.js";
import { gainWords, harvestPlan, turnWords } from "./life-rpg-growth.js";
import { currentLifeStep, QUEST_STATUS, seniorHas } from "./life-rpg-quests.js";
import { createProjectView } from "./project-view.js";
import { createQuestsPage } from "./quests-view.js";
import { createSeniorView } from "./senior-view.js";
import { createWorkbenchView } from "./workbench-view.js";

const MY_ROOM = "ROOM_PERSONAL_BASIC", LOBBY = "ROOM_DORM1_LOBBY";
const PROP_PRIORITY = 205; // just below the plants: a ready plant beside the bench goes first
const DAY_CHECK_SECONDS = 1;
const TALK_SIDE = .72, TALK_SIDE_UPRIGHT = .4, TALK_TURN_SECONDS = .7; // radians beside the senior, who would stand hidden behind the player; an upright screen is too narrow for as much
const NAME_REACH = 4.5, PROP_HEIGHT = 2; // names appear on the way there; whoever flies over is not stopped
const SENIOR_HINTS = Object.freeze({ [QUEST_STATUS.OFFERED]: "부탁할 일이 있어요", [QUEST_STATUS.READY]: "소식을 기다려요" });
const LOADING_STEP = lifeStep(LIFE_STEP.WAIT, "⏳", "내 생활 기록을 불러오는 중");
const INVENTORY_AGAIN_MS = 900; // the account's own inventory and wallet windows, once after a run of changes
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function loadStyle(doc) {
  const link = doc.createElement("link");
  link.rel = "stylesheet"; link.href = new URL("./life-loop.css", import.meta.url).href;
  return new Promise(resolve => { link.onload = link.onerror = () => resolve(link); doc.head.append(link); });
}
function deviceStorage(windowRef) { try { return windowRef.localStorage; } catch { return null; } }

function showSessionNotice(doc, code, showWorldStatus) {
  let notice = doc.getElementById("life-loop-session-notice");
  if (!notice) {
    notice = doc.createElement("output");
    notice.id = "life-loop-session-notice";
    notice.className = "life-chip life-session-notice";
    notice.setAttribute("role", "status");
    doc.body.append(notice);
  }
  notice.textContent = LIFE_LOOP_SESSION_NOTICE[code];
  showWorldStatus?.(notice.textContent);
}

// Never open the shared store before the origin-wide lock has been granted. On pagehide
// tear down the runtime before releasing the lock; BFCache must not revive a writer that
// another tab has since replaced. Startup failure retains the lock until the page leaves.
export async function startLifeLoop(options) {
  const { doc = document, windowRef = window, showWorldStatus } = options;
  let session, api, left = false, runtimeStarted = false, style;
  const onHide = event => {
    left = true;
    if (event.persisted) windowRef.addEventListener("pageshow", () => {
      // The old runtime and its style were removed. Do not silently reacquire on restore.
      loadStyle(doc).then(() => showSessionNotice(doc, "RETURNED", showWorldStatus));
    }, { once: true });
    if (api) api.stop();
    else {
      style?.remove();
      // A partially installed runtime on a cached page has not proved teardown.
      if (!runtimeStarted) session?.release?.();
    }
  };
  windowRef.addEventListener("pagehide", onHide, { once: true });
  let locks = null;
  try { locks = windowRef.navigator?.locks ?? null; } catch { /* denied secure-context capability */ }
  session = await claimLifeLoopSession(locks);
  if (left) { session.release?.(); return null; }
  style = await loadStyle(doc);
  if (left) { style.remove(); session.release?.(); return null; }
  if (!session.ok) {
    showSessionNotice(doc, session.code, showWorldStatus);
    windowRef.removeEventListener("pagehide", onHide);
    return null;
  }
  try {
    runtimeStarted = true;
    api = startLifeLoopRuntime({ ...options, doc, windowRef, style, releaseSession() {
      windowRef.removeEventListener("pagehide", onHide);
      session.release();
    } });
    return api;
  } catch (error) {
    // A partially installed feature may still hold listeners; keep its lock until pagehide
    // or document destruction rather than admitting another writer alongside it.
    showSessionNotice(doc, "UNAVAILABLE", showWorldStatus);
    throw error;
  }
}

function startLifeLoopRuntime({
  app, canvas, camera, campusRoot, player, controller, orbit, character, contextActions, interactionAction, inputFocus,
  rooms, personalRoom, personalRoomScene, roomFurniture, seats, combatRuntime, photoMode, cinematic, lobbyWorld, lobbyTransition,
  biryongRealm, online, inventory = null, wallet = null, showWorldStatus, guideToDorm1, reducedMotion, groundAt, otherGuidance = () => false, doc, windowRef, style, releaseSession
}) {
  const still = () => reducedMotion.matches, createId = () => windowRef.crypto.randomUUID();
  const touch = windowRef.matchMedia("(pointer: coarse)").matches, sound = id => requestSound(doc.body, id);
  const trial = createLifeLoopStore({ storage: deviceStorage(windowRef), windowRef });
  const store = createLifeLoopLedger({ trial,
    openAccount: ({ userId, isCurrent, onChange }) => online?.supabase && createLifeLoopAccount({ client: online.supabase, isCurrent: () => isCurrent() && online.userId === userId, onChange }) });

  // ---- what the player is doing -------------------------------------------------------------------------
  const facing = { x: 0, z: 1 };
  function forward() {
    // Not from the Euler angles: beyond ±90° their Y alone is not the heading.
    const { x, y, z, w } = player.getLocalRotation();
    facing.x = 2 * (x * z + w * y); facing.z = 1 - 2 * (x * x + y * y);
    return facing;
  }
  /** Why nothing may be done with the hands now, or null. The same words end a harvest that is under way. */
  function blocked() {
    if (lobbyWorld.active || lobbyTransition.active) return "LOBBY";
    if (rooms.status().busy || biryongRealm?.busy) return "TRANSITION";
    if (cinematic.active) return "CINEMATIC";
    if (photoMode.active) return "PHOTO";
    if (combatRuntime.active) return "COMBAT";
    if (controller.mounted) return "MOUNTED";
    if (controller.swimming === true) return "SWIMMING";
    if (seats.isSeated) return "SEATED";
    return inputFocus.can("WORLD_ACTION") ? null : "INPUT_LOCKED";
  }
  const situation = away => ({ position: player.getLocalPosition(), forward: forward(), blocked: away ?? blocked(),
    grounded: controller.grounded === true, moving: controller.moving === true, firstPerson: orbit.firstPerson === true });
  const elsewhere = () => rooms.insideRoom ? "INDOORS" : biryongRealm?.inBiryong ? "OTHER_REGION" : null;
  const inMyRoom = () => rooms.currentSpace === MY_ROOM && rooms.status().metadata?.visitRole !== "visitor";

  // ---- the yard, the hands and the marks ----------------------------------------------------------------
  const view = createLifeLoopWorldView({ app, campusRoot, groundAt, reducedMotion: still });
  const tool = createHarvestTool({ app, character, reducedMotion: still });
  const marks = createLifeLoopMarks({ doc, camera, canvas, reducedMotion: still });
  let holding = null, gathering = null;
  const hold = createHoldInput({ windowRef, documentRef: doc, button: doc.getElementById("context-action"),
    isHoldAction: () => gathering.isHoldAction(), interact: interactionAction, onRelease: (source, reason) => gathering.release(source, reason) });
  gathering = createLifeLoopGathering({
    store, view, tool, contextActions, createId, getSituation: () => situation(elsewhere()), holdSource: () => hold.source,
    facePoint(point) { const { x, z } = player.getLocalPosition(); player.setLocalEulerAngles(0, Math.atan2(point.x - x, point.z - z) * 180 / Math.PI, 0); },
    // The World has posed the character for this frame already; asked again without time, it only changes the pose.
    applyPose: poseOffsets => character.update(0, { mounted: false, moving: false, grounded: true, poseOffsets }),
    basketPoint() { const { x, y, z } = player.getLocalPosition(), ahead = forward(); return { x: x + ahead.x * .4, y: y - PLAYER_ORIGIN_Y + .4, z: z + ahead.z * .4 }; },
    onStatus: showWorldStatus,
    onHold(next) { if (next && !holding) sound("sfx_footstep_soft_outdoor"); holding = next; },
    onGain({ node, grants, bonus, xp }) {
      const [{ itemId, quantity }] = grants, { icon, name } = LIFE_ITEM_BY_ID.get(itemId), words = gainWords(xp, store.state.rpg.xp), extra = bonus ? ` (보너스 +${bonus.quantity})` : "";
      marks.gain(view.anchor(node.nodeId), `${icon} ${name} +${quantity}${extra}${words && `\n${words}`}`);
      showWorldStatus([`${name} +${quantity}${extra}`, `가방에 ${store.held(itemId)}개`, words].filter(Boolean).join(" · "));
      sound(xp.to > xp.from ? "sfx_level_up" : "sfx_furniture_place");
    }
  });

  // ---- the room -----------------------------------------------------------------------------------------
  const layer = createCraftedRoomLayer({ app, doc, scene: personalRoomScene });
  const placement = createCraftedPlacement({ doc, windowRef, store, layer, contextActions, createId, inMyRoom,
    openRoom: () => panel.open("room"), closeRoom: () => panel.close(), getSituation: () => situation(),
    getRoomObjects: () => roomFurniture.state().objects,
    getSolids: () => personalRoomScene.ownedFurniture.obstacles.filter(({ id }) => id.startsWith("personal_decor_")),
    onStatus: showWorldStatus,
    onPlaced({ itemId, moved }) {
      sound("sfx_furniture_place");
      if (itemId === LIFE_ITEM.FRAME) showWorldStatus(moved ? "액자를 옮겼어요." : "책상 위 액자를 선택해 엽서를 끼워 보세요.");
      else showWorldStatus(moved ? "쿠션을 옮겼어요." : "쿠션을 놓았어요! 가방에서 탁상 액자 만들기도 골라 보세요.");
    } });

  // ---- the workbench, the notice board and the bag ------------------------------------------------------
  const focus = createInputFocusOwner({ manager: inputFocus, ownerId: LIFE_PANEL_OWNER_ID, policy: INPUT_FOCUS_POLICY.BLOCKING_UI });
  /** Near one of the two people of the yard: the camera steps aside and the window closes when one walks off. */
  const near = (person, reach) => rooms.currentSpace === "campus" && !elsewhere() && flat(player.getLocalPosition(), person.position) <= reach;
  const growthPage = createGrowthPage({ store, createId, onLearned: () => sound("sfx_reward") });
  const senior = createLifeSenior({ app, campusRoot, groundAt, reducedMotion: still });
  const buyer = createLifeSenior({ app, campusRoot, groundAt, reducedMotion: still, person: LIFE_BUYER });
  const TALKS = { senior: LIFE_SENIOR, buyer: LIFE_BUYER };
  let talkTurn = 0;
  /** The camera steps aside once as the talk begins, so that both are in the picture left of the panel. */
  function turnToTalk(seconds) {
    const person = TALKS[panel.view];
    if (talkTurn <= 0 || !person || orbit.firstPerson) return;
    const { x, z } = player.getLocalPosition(), wanted = -Math.atan2(person.position.x - x, person.position.z - z) - (windowRef.innerWidth < windowRef.innerHeight ? TALK_SIDE_UPRIGHT : TALK_SIDE);
    const gap = Math.atan2(Math.sin(wanted - orbit.yaw), Math.cos(wanted - orbit.yaw));
    talkTurn -= seconds;
    orbit.yaw += still() || talkTurn <= 0 ? gap : gap * (1 - Math.exp(-9 * seconds));
    if (still()) talkTurn = 0;
  }
  const seniorView = createSeniorView({ store, createId, otherGuidance, inReach: () => near(LIFE_SENIOR, LIFE_SENIOR.release),
    onDone({ type, receipt, text }) {
      if (type === "TRACK") return showWorldStatus(text);
      sound(type === "ACCEPT" ? "sfx_ui_button" : receipt.xp.to > receipt.xp.from ? "sfx_level_up" : "sfx_reward");
    } });
  const buyerView = createBuyerView({ store, createId, inReach: () => near(LIFE_BUYER, LIFE_BUYER.release), onSold: () => sound("sfx_shop_purchase") });
  const panel = createLifeLoopPanel({ doc, focus, onLate: showWorldStatus, views: {
    room: placement.view,
    workbench: createWorkbenchView({ store, createId, preview: createCraftedPreview({ doc, reducedMotion: still }),
      onCrafted({ recipe, receipt, close }) {
        const { itemId } = recipe.output, finished = itemId === LIFE_ITEM.CUSHION || itemId === LIFE_ITEM.FRAME;
        view.showMade(itemId);
        sound(receipt.xp.to > receipt.xp.from ? "sfx_level_up" : finished ? "sfx_reward" : "sfx_cook_done");
        if (!finished) return;
        close();
        const back = receipt.returned && `${LIFE_ITEM_BY_ID.get(receipt.returned.itemId).name} ${receipt.returned.quantity}개를 돌려받았어요.`;
        showWorldStatus([currentStep().step.id === LIFE_STEP.SELL ? `${LIFE_ITEM_BY_ID.get(itemId).name}${itemId === LIFE_ITEM.FRAME ? "를" : "을"} 만들었어요! 공방지기에게 팔아 보세요.` : itemId !== LIFE_ITEM.FRAME ? "쿠션을 만들었어요! 내 방에 놓아 보세요." : currentStep().step.id === LIFE_STEP.REPORT ? "탁상 액자를 만들었어요! 정문 선배에게 가져가 보세요." : "탁상 액자를 만들었어요! 내 방 책상에 놓아 보세요.",
          back, gainWords(receipt.xp, store.state.rpg.xp)].filter(Boolean).join(" "));
      } }),
    project: createProjectView({ store, createId, onContributed: receipt => sound(receipt.stageFinished || receipt.xp.to > receipt.xp.from ? "sfx_level_up" : "sfx_reward") }),
    bag: createBagView({ store, canGuide: () => !elsewhere(), onGuide: guideToDorm1, growth: growthPage, quests: createQuestsPage({ store, otherGuidance }) }),
    senior: seniorView,
    buyer: buyerView
  }, onOpenChange(open, name) {
    talkTurn = open && TALKS[name] ? TALK_TURN_SECONDS : 0;
    if (open) store.refresh(); // another device of the account may have gone on meanwhile
  } });
  const openBag = () => !blocked() && panel.open("bag");
  const chip = createLifeLoopChip({ doc, onOpen: openBag, kept: () => store });
  const props = [
    { id: "life-workbench", view: "workbench", place: LIFE_WORKBENCH, height: 1.5, icon: "🧵", label: "작업대 쓰기", title: "생활 작업대", hint: () => "모은 재료로 만들어요" },
    { id: "life-project-board", view: "project", place: LIFE_PROJECT_BOARD, height: 1.75, icon: "🏗️", label: "건설 게시판 보기", title: "행복기숙사 모의 건설", hint: () => `모의 진행 ${Math.round(projectProgress(store.state.project) * 100)}%` },
    { id: LIFE_BUYER.id, view: "buyer", place: LIFE_STALL, height: 1.62, icon: "🪙", label: "물건 팔기", title: LIFE_BUYER.name, hint: buyerHint },
    { id: LIFE_SENIOR.id, view: "senior", place: LIFE_SENIOR, height: 1.2, icon: "💬", label: "선배와 이야기하기", title: LIFE_SENIOR.name, hint: () => SENIOR_HINTS[currentStep().has] ?? "생활 실습 의뢰" }
  ];

  function buyerHint() {
    const { market } = store.state;
    return !market ? store.canReset ? "만든 물건을 사요 · 로그인 필요" : "만든 물건을 사요" : coinsLeft(market) ? `오늘 ${coinsLeft(market)}코인까지 더 사요` : "오늘은 다 샀어요";
  }

  let steps = { state: null };
  /** The step on the chip and what the senior has, worked out once for every state of the ledger. */
  function currentStep() {
    const state = store.state;
    if (store.kept === LIFE_KEPT.LOADING) return steps = { state: null, step: LOADING_STEP, has: null };
    if (steps.state !== state) { const at = store.now(); steps = { state, step: currentLifeStep(state, at), has: seniorHas(state, at) }; }
    return steps;
  }

  // ---- every frame, after the World's own update --------------------------------------------------------
  function keepOutOfProps() {
    if (elsewhere() || photoMode.active || lobbyWorld.active || lobbyTransition.active || cinematic.active) return;
    const position = player.getLocalPosition();
    if (position.y - PLAYER_ORIGIN_Y - groundAt(position.x, position.z) > PROP_HEIGHT) return;
    const { radius } = controller.mounted ? MOUNT_SHAPE : WALK_SHAPE, free = pushedOutOfProps(position, radius) ?? pushedOffSenior(position, radius);
    if (!free) return;
    player.setLocalPosition(free.x, position.y, free.z);
    orbit.apply(player.getLocalPosition(), character.eyeHeight);
  }
  function offerProps(now) {
    let nearest = null;
    for (const prop of props) {
      const distance = flat(now.position, prop.place.position), reachable = !now.blocked && now.grounded && distance <= prop.place.reach;
      contextActions.set(prop.id, reachable ? { id: prop.id, icon: prop.icon, label: prop.label, shortcut: "F", priority: PROP_PRIORITY, distance, pressed: false, trigger: () => panel.open(prop.view) } : null);
      if (distance <= NAME_REACH && (!nearest || distance < nearest.distance)) nearest = { prop, distance, near: reachable };
    }
    return nearest;
  }
  /** The turn of a technique that counts, before the hold begins. */
  function bonusOf(node) {
    const { bonus } = harvestPlan(store.state.rpg, node);
    return bonus ? ` · ${turnWords(bonus)}` : "";
  }
  function nameNearest(now) {
    const prop = offerProps(now), plant = gathering.near ?? nearestNode(store, now.position, NAME_REACH), inReach = plant !== null && plant === gathering.near;
    if (now.blocked) return marks.name(null);
    // What F would do now comes first, then whatever is nearest on the way.
    if (plant && (inReach && plant.ready || !prop?.near && !(prop?.distance < plant.distance))) {
      const hint = !plant.ready ? `다시 준비 중 · ${Math.max(1, Math.ceil((store.nodeReadyAt(plant.node.nodeId) - store.now()) / 1000))}초` : !inReach ? "가까이 가면 채집할 수 있어요" : `${touch ? "버튼을 꾹 눌러 채집" : "F를 길게 눌러 채집"}${bonusOf(plant.node)}`;
      return marks.name({ point: view.anchor(plant.node.nodeId), icon: LIFE_ITEM_BY_ID.get(plant.node.itemId).icon, title: plant.node.name, near: inReach && plant.ready, hint });
    }
    return marks.name(prop && { point: prop.prop.place === LIFE_SENIOR ? senior.anchor(prop.prop.height) : view.anchorOf(prop.prop.place, prop.prop.height), icon: prop.prop.icon, title: prop.prop.title, hint: prop.prop.hint(), near: prop.near });
  }
  let last = windowRef.performance.now(), untilDayCheck = 0;
  function frame(dt) {
    // The engine shortens long frames. A hold has to take as long as it says, so it counts real time.
    const at = windowRef.performance.now(), real = (at - last) / 1000, mine = inMyRoom();
    last = at;
    // Midnight ends the request of the day, also while its window stands open.
    if ((untilDayCheck -= real) <= 0) { untilDayCheck = DAY_CHECK_SECONDS; if (store.observeDay()) steps.state = null; }
    const talksTo = TALKS[panel.view];
    if (talksTo && !near(talksTo, talksTo.release)) panel.close({ restoreFocus: false });
    turnToTalk(real);
    keepOutOfProps();
    const now = gathering.update(real), space = rooms.currentSpace;
    view.update(dt, player.getLocalPosition());
    const { step, has } = currentStep();
    if (space === "campus") senior.update(dt, player.getLocalPosition(), { calls: has !== null, talking: panel.view === "senior" });
    if (space === "campus") buyer.update(dt, player.getLocalPosition(), { calls: step.id === LIFE_STEP.SELL, talking: panel.view === "buyer" });
    if (space === "campus") nameNearest(now); else { for (const { id } of props) contextActions.set(id, null); marks.name(null); }
    const piece = placement.update(dt, mine);
    if (piece?.itemId === LIFE_ITEM.FRAME) {
      const title = journalName(store.state.postcardByPlacementId[piece.id]) ?? "빈 탁상 액자";
      marks.name({ point: layer.anchor(piece.id, .5), icon: "🖼️", title, hint: "엽서 · 옮기기 · 회수", near: true });
    } else if (piece) marks.name({ point: layer.anchor(piece.id, .32), icon: "🛋️", title: "직접 만든 쿠션", hint: "옮기거나 가방에 넣기", near: true });
    marks.hold(holding && { point: view.anchor(holding.node.nodeId), icon: holding.node.toolIcon ?? "🧺", progress: holding.progress });
    contextActions.set(GUEST_DOOR_ACTION_ID, guestRoomDoor({ rooms, hasAccount: personalRoom.available === true, position: now.position, blocked: blocked() || !now.grounded }));
    const free = inputFocus.can("WORLD_ACTION") && !lobbyWorld.active && !lobbyTransition.active && !cinematic.active && !photoMode.active && !combatRuntime.active;
    marks.update(dt, free);
    const shown = free && (space !== MY_ROOM || mine) && !placement.active && !biryongRealm?.inBiryong && ["campus", LOBBY, MY_ROOM].includes(space);
    // One guidance at a time: another one that is under way keeps the arrow, and the errand's comes back after it.
    const aside = shown && Boolean(step.quest) && otherGuidance() === true;
    chip.update(step, shown, shown && !aside ? wayTo(placeOfStep(step, { store, position: now.position, space }), now.position, orbit.yaw) : null, { aside: aside ? "다른 길 안내 중" : null, waiting: growthPage.waiting });
  }

  // ---- everything that ends what is under way -----------------------------------------------------------
  function interrupt(reason) { gathering.cancel(reason); placement.stop(); panel.close({ restoreFocus: false }); }
  let account, told = false, again = null;
  /** The server has moved goods or coins of the account: the World's own windows read them again. */
  function accountChanged(type) {
    windowRef.clearTimeout(again);
    again = windowRef.setTimeout(() => { void inventory?.refresh("life-rpg"); }, INVENTORY_AGAIN_MS);
    if (type === "SELL") void wallet?.refresh("life-rpg");
  }
  const stops = [
    store.subscribe(({ type, receipt, undone }) => {
      view.setProject(store.state.project); panel.render();
      if (receipt && !store.canReset) accountChanged(type);
      // Who has practised here before looks for it in the empty bag of the account.
      if (type === "READ" && !told && trial.state.milestones.firstHarvestAt && !store.state.milestones.firstHarvestAt) {
        told = true;
        showWorldStatus("내 계정의 생활 기록이에요. 로그인 전에 체험한 기록은 옮기지 않고 이 기기에만 따로 남아 있어요.");
      }
      if (undone) showWorldStatus("다른 창에서 한 일과 겹쳐서 이 창에서 한 일을 되돌렸어요.");
    }),
    // Another window of the World that takes the input closes ours instead of lying below or above it.
    inputFocus.subscribe(({ topOwners }) => { if (panel.view && topOwners.join() !== LIFE_PANEL_OWNER_ID) panel.close({ restoreFocus: false }); }),
    rooms.onChange(() => { placement.stop(); if (panel.view) panel.close({ restoreFocus: false }); }),
    online?.onIdentity?.(identity => { const next = identity?.userId ?? null; if (account !== undefined && account !== next) interrupt("ACCOUNT_CHANGED"); account = next; store.setAccount(next); })
  ];
  const onKey = event => {
    if (event.code !== "KeyB" || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (panel.view === "bag") panel.close(); else if (!chip.element.hidden) openBag();
  };
  // Whoever comes back from another window or tab reads the question again before it counts.
  const onAway = () => { if (seniorView.interrupt()) panel.render(); };
  const onReturn = () => { if (doc.visibilityState !== "hidden") store.refresh(); };
  windowRef.addEventListener("keydown", onKey);
  windowRef.addEventListener("blur", onAway);
  doc.addEventListener("visibilitychange", onAway);
  doc.addEventListener("visibilitychange", onReturn);
  for (const name of ["focus", "online"]) windowRef.addEventListener(name, onReturn);
  store.observeDay();
  view.setProject(store.state.project);
  app.on("update", frame);

  let stopped = false;
  const api = Object.freeze({
    store, panel, gathering, placement, view, layer, senior, buyer,
    status: () => ({ step: currentStep().step, senior: { ...senior.status(), has: currentStep().has }, panel: panel.view, holding: holding && { nodeId: holding.node.nodeId, progress: holding.progress }, placing: placement.status, room: layer.status(), yard: view.counts(), persistent: store.persistent, kept: store.kept }),
    stop() {
      if (stopped) return;
      stopped = true;
      interrupt("STOPPED");
      app.off("update", frame);
      windowRef.removeEventListener("keydown", onKey);
      windowRef.removeEventListener("blur", onAway);
      doc.removeEventListener("visibilitychange", onAway);
      doc.removeEventListener("visibilitychange", onReturn);
      for (const name of ["focus", "online"]) windowRef.removeEventListener(name, onReturn);
      windowRef.clearTimeout(again);
      for (const stop of stops) stop?.();
      for (const part of [gathering, hold, placement, layer, tool, view, senior, buyer, marks, chip, panel, store]) part.dispose();
      for (const id of [GUEST_DOOR_ACTION_ID, ...props.map(prop => prop.id)]) contextActions.clear(id);
      style.remove(); delete windowRef.__INHAGAME_LIFE_LOOP__;
      releaseSession();
    }
  });
  windowRef.__INHAGAME_LIFE_LOOP__ = api;
  return api;
}

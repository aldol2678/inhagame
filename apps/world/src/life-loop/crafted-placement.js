// F confirms, R rotates, Z picks another desk slot, X returns a piece to the bag,
// Escape cancels. Moving a piece temporarily hides the original without changing it.
import { FURNITURE_ERRORS } from "../rooms/furniture-layout.js";
import { WALK_SHAPE } from "../player-dimensions.js";
import { CRAFTED_ERRORS, CRAFTED_PLACEMENT_LIMIT, craftedBox, craftedPlacementAt, craftedPlacementError } from "./crafted-furniture-rules.js";
import { createCraftedRoomView } from "./crafted-room-view.js";
import { firstFrameSlot, frameSlots, withinDeskReach } from "./frame-slots.js";
import { LIFE_ITEM, LIFE_ITEM_BY_ID } from "./life-loop-catalog.js";
import { domKit } from "./life-loop-dom.js";
import { isPending, whenSettled } from "./life-loop-ledger.js";
import { accountRefusal } from "./life-loop-words.js";

export const PLACE_ACTION_ID = "life-place", MOVE_ACTION_ID = "life-move";
const PLACE_PRIORITY = 100, MOVE_PRIORITY = 140, DESK_PRIORITY = 265, PLACING_PRIORITY = 1000;
const AHEAD = 1.25, MOVE_REACH = 1, CHECK_SECONDS = 1;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const meet = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ && a.minY < b.maxY && a.maxY > b.minY;
const isFrame = piece => piece?.itemId === LIFE_ITEM.FRAME;
const objectName = itemId => itemId === LIFE_ITEM.FRAME ? "탁상 액자를" : "쿠션을";
const problemText = code => code === "TOO_FAR" ? "오른쪽 책상 앞으로 가세요. 책상 위에만 놓을 수 있어요."
  : CRAFTED_ERRORS[code] ?? FURNITURE_ERRORS.INVALID_LAYOUT;

/** The room's saved layout, decorative solids and the player's own feet all count. */
export function placementProblem(placement, { crafted, roomObjects, solids = [], feet }) {
  if (crafted.length >= CRAFTED_PLACEMENT_LIMIT && !crafted.some(piece => piece.id === placement.id)) return "PLACEMENT_LIMIT";
  const error = craftedPlacementError(placement, { crafted, roomObjects });
  if (error) return error;
  const box = craftedBox(placement), { radius } = WALK_SHAPE;
  if (solids.some(solid => meet(box, solid))) return "FURNITURE_OVERLAP";
  return placement.surface === "floor" && feet.x > box.minX - radius && feet.x < box.maxX + radius && feet.z > box.minZ - radius && feet.z < box.maxZ + radius ? "PLAYER_IN_WAY" : null;
}

export function createCraftedPlacement({
  doc = document, windowRef = window, store, layer, contextActions, createId, getSituation,
  getRoomObjects = () => [], getSolids = () => [], onStatus = () => {}, onPlaced = () => {},
  openRoom = () => false, closeRoom = () => false, inMyRoom = () => true
}) {
  const { el, button } = domKit(doc), bar = el("div", "life-place-bar"), note = el("p", "life-place-note");
  const controls = el("div", "life-place-buttons"), turnButton = button("", "🔄 돌리기", turn), bagButton = button("", "가방에 넣기", () => toBag()), stopButton = button("", "취소", stop);
  const nextButton = button("life-next-slot", "다음 자리", nextSlot);
  turnButton.dataset.key = "R"; nextButton.dataset.key = "Z"; bagButton.dataset.key = "X"; stopButton.dataset.key = "Esc";
  note.setAttribute("role", "status"); controls.append(turnButton, nextButton, bagButton, stopButton); bar.append(note, controls); bar.hidden = true;
  bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "가구 놓을 자리 정하기");
  bar.addEventListener("pointerdown", event => event.stopPropagation());
  doc.body.append(bar);
  let placing = null, sinceCheck = CHECK_SECONDS, putting = false;
  const clearing = new Set(); // pieces whose way back into the bag is asked for already

  const nearby = position => store.state.placements
    .filter(piece => isFrame(piece) ? withinDeskReach(position) : flat(piece, position) <= MOVE_REACH)
    .sort((a, b) => flat(a, position) - flat(b, position));
  const held = () => [LIFE_ITEM.FRAME, LIFE_ITEM.CUSHION].filter(itemId => store.held(itemId));
  const choices = () => [...nearby(getSituation().position), ...held().map(itemId => ({ itemId }))];
  const menu = createCraftedRoomView({ store, layer, createId, choices, inMyRoom, closeRoom, start, toBag });
  const problem = piece => placementProblem(piece, { crafted: store.state.placements, roomObjects: getRoomObjects(), solids: getSolids(), feet: getSituation().position });
  const free = piece => !problem(piece);

  function start(itemId, piece = null) {
    if (placing || putting || !inMyRoom() || getSituation().blocked) return false;
    const id = piece?.id ?? createId(), desk = itemId === LIFE_ITEM.FRAME;
    const slot = desk ? piece ?? firstFrameSlot(id, free) : null;
    placing = { id, itemId, yaw: slot?.yaw ?? piece?.yaw ?? 0, moving: piece !== null, placement: slot, problem: null };
    bagButton.hidden = !placing.moving;
    nextButton.hidden = !desk;
    bar.dataset.desk = String(desk);
    bar.hidden = false;
    return true;
  }
  function stop() {
    if (!placing) return false;
    placing = null; bar.hidden = true; layer.showGhost(null);
    return true;
  }
  function turn() { if (placing && !putting) placing.yaw = (placing.yaw + 45) % 360; }
  function nextSlot() {
    if (!isFrame(placing) || putting) return;
    const slots = frameSlots(placing.id, placing.yaw, free);
    const index = slots.findIndex(slot => flat(slot, placing.placement) === 0);
    if (!slots.length || slots.length === 1 && index === 0) return onStatus("이 방향에 빈 자리가 없어요. 돌려 보세요.");
    placing.placement = slots[(index + 1) % slots.length];
  }
  function toBag(piece = placing?.moving ? placing : null) {
    if (!piece || putting || clearing.has(piece.id) || !inMyRoom()) return;
    clearing.add(piece.id);
    const answer = store.takeBack({ requestId: createId(), placementId: piece.id });
    stop();
    whenSettled(answer, result => {
      clearing.delete(piece.id);
      onStatus(result.ok ? `${objectName(piece.itemId)} 가방에 넣었어요.` : accountRefusal(result.code) ?? "가방에 넣지 못했어요.");
    });
  }
  function preview({ position, forward }) {
    const point = isFrame(placing) ? placing.placement : { x: position.x + forward.x * AHEAD, z: position.z + forward.z * AHEAD };
    placing.placement = craftedPlacementAt({ id: placing.id, itemId: placing.itemId, point, yaw: placing.yaw });
    placing.problem = isFrame(placing) && !withinDeskReach(position) ? "TOO_FAR" : problem(placing.placement);
  }
  function putDown() {
    const situation = getSituation();
    if (!placing || putting || !inMyRoom() || situation.blocked) return false;
    preview(situation);
    if (placing.problem) { onStatus(problemText(placing.problem)); return false; }
    const mine = placing, { itemId, placement } = placing, answer = store.place({ requestId: createId(), placement });
    putting = isPending(answer);
    const settled = whenSettled(answer, result => {
      putting = false;
      const still = placing === mine;
      if (!result.ok) { onStatus(accountRefusal(result.code) ?? CRAFTED_ERRORS[result.code] ?? "놓지 못했어요. 원래 상태로 유지돼요."); if (still && result.code === "NOT_ENOUGH") stop(); return false; }
      if (still) stop();
      onPlaced({ itemId, moved: result.receipt.moved });
      return true;
    });
    return isPending(answer) || settled;
  }
  /** Reconcile only the pieces the room's own furniture displaces, including a late load. */
  function makeRoom(placements) {
    const roomObjects = getRoomObjects();
    if (!roomObjects.length) return;
    for (const piece of placements) {
      if (clearing.has(piece.id) || !craftedPlacementError(piece, { roomObjects })) continue;
      clearing.add(piece.id);
      whenSettled(store.takeBack({ requestId: createId(), placementId: piece.id }), result => {
        clearing.delete(piece.id);
        if (result.ok) onStatus(`새로 놓인 가구와 겹친 ${objectName(piece.itemId)} 가방에 넣었어요.`);
      });
    }
  }
  const onKey = event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    if (event.code === "KeyX" && menu.hasPiece) { event.preventDefault(); event.stopPropagation(); menu.takeBack(); return; }
    if (!placing || getSituation().blocked) return;
    const act = { KeyR: turn, KeyZ: isFrame(placing) ? nextSlot : null, KeyX: placing.moving ? toBag : null, Escape: stop }[event.code];
    if (!act) return;
    event.preventDefault(); event.stopPropagation(); act();
  };
  windowRef.addEventListener("keydown", onKey, true);
  const onLockChange = () => { if (placing && !doc.pointerLockElement && doc.hasFocus()) stop(); };
  doc.addEventListener("pointerlockchange", onLockChange);

  return Object.freeze({
    view: menu.view,
    get active() { return placing !== null; },
    get status() { return placing && { ...placing }; },
    stop,
    update(dt, mine) {
      const situation = getSituation();
      if (!mine) sinceCheck = CHECK_SECONDS;
      else if (!situation.blocked && (sinceCheck += dt) >= CHECK_SECONDS) { sinceCheck = 0; makeRoom(store.state.placements); }
      const { placements, postcardByPlacementId } = store.state;
      if (placing && (!mine || situation.blocked)) stop();
      if (placing?.moving && !placements.some(({ id }) => id === placing.id)) stop();
      layer.show(placements, { visible: mine, without: placing?.moving ? placing.id : null, postcards: postcardByPlacementId });
      if (!mine || situation.blocked) { contextActions.set(PLACE_ACTION_ID, null); contextActions.set(MOVE_ACTION_ID, null); return null; }
      if (placing) {
        if (!putting) preview(situation); // on its way to the server it stays where it was put
        layer.showGhost(placing.placement, !placing.problem, postcardByPlacementId[placing.id]);
        const text = putting ? "놓는 중…" : placing.problem ? problemText(placing.problem) : isFrame(placing) ? `책상 위 · ${placing.yaw}° · 자리를 고르고 놓아 보세요.`
          : placing.placement.surface === "bed" ? "침대 위에 놓을 수 있어요." : "여기에 놓을 수 있어요. 걸어서 자리를 옮겨 보세요.";
        if (note.textContent !== text) note.textContent = text;
        bar.dataset.free = String(!placing.problem);
        contextActions.set(MOVE_ACTION_ID, null);
        contextActions.set(PLACE_ACTION_ID, { id: PLACE_ACTION_ID, icon: LIFE_ITEM_BY_ID.get(placing.itemId).icon, label: putting ? "놓는 중…" : placing.problem ? "여기엔 놓을 수 없어요" : "여기에 놓기", shortcut: "F", priority: PLACING_PRIORITY, distance: 0, pressed: false, trigger: putDown });
        return null;
      }
      const near = nearby(situation.position), piece = near[0], bag = held(), itemId = piece?.itemId ?? bag[0];
      const choose = near.length + bag.length > 1 || isFrame(piece), desk = withinDeskReach(situation.position) && (near.some(isFrame) || bag.includes(LIFE_ITEM.FRAME));
      const label = isFrame(piece) ? "액자 · 엽서 보기" : choose ? "가구 선택" : piece ? "쿠션 옮기기" : itemId === LIFE_ITEM.FRAME ? "탁상 액자 놓기" : "쿠션 놓기";
      const action = itemId && {
        icon: LIFE_ITEM_BY_ID.get(itemId).icon, label, shortcut: "F", priority: desk ? DESK_PRIORITY : piece ? MOVE_PRIORITY : PLACE_PRIORITY,
        distance: piece ? flat(piece, situation.position) : 0, pressed: false, targetId: piece?.id ?? itemId,
        trigger: () => choose ? inMyRoom() && !getSituation().blocked && openRoom() : start(itemId, piece)
      };
      contextActions.set(MOVE_ACTION_ID, piece ? action : null);
      contextActions.set(PLACE_ACTION_ID, piece ? null : action);
      return piece ?? null;
    },
    dispose() { stop(); windowRef.removeEventListener("keydown", onKey, true); doc.removeEventListener("pointerlockchange", onLockChange); contextActions.clear(PLACE_ACTION_ID); contextActions.clear(MOVE_ACTION_ID); bar.remove(); }
  });
}

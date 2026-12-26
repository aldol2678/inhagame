// Putting a crafted piece into the room by walking: it hovers ahead of the player, green where it may lie and
// red with the reason where it may not. F or the F button puts it down, R turns it, X puts it back into the
// bag and Escape leaves everything as it was. Nothing changes before it is put down.
import { FURNITURE_ERRORS } from "../rooms/furniture-layout.js";
import { WALK_SHAPE } from "../player-dimensions.js";
import { CRAFTED_ERRORS, craftedBox, craftedPlacementAt, craftedPlacementError } from "./crafted-furniture-rules.js";
import { LIFE_ITEM, lifeItemName } from "./life-loop-catalog.js";
import { domKit } from "./life-loop-dom.js";

export const PLACE_ACTION_ID = "life-place", MOVE_ACTION_ID = "life-move";
const PLACE_PRIORITY = 100, MOVE_PRIORITY = 140, PLACING_PRIORITY = 1000; // doors and seats go before the first two
const AHEAD = 1.25, MOVE_REACH = 1, CHECK_SECONDS = 1; // nearer than AHEAD the player's own back hides the piece
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const meet = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ && a.minY < b.maxY && a.maxY > b.minY;

/**
 * Why a piece may not lie there now, or null. `solids` are things the room shows but its layout rules do
 * not know, such as the reading table of an empty room. The player's own feet count too.
 */
export function placementProblem(placement, { crafted, roomObjects, solids = [], feet }) {
  const error = craftedPlacementError(placement, { crafted, roomObjects });
  if (error) return error;
  const box = craftedBox(placement), { radius } = WALK_SHAPE;
  if (solids.some(solid => meet(box, solid))) return "FURNITURE_OVERLAP";
  return placement.surface === "floor" && feet.x > box.minX - radius && feet.x < box.maxX + radius && feet.z > box.minZ - radius && feet.z < box.maxZ + radius ? "PLAYER_IN_WAY" : null;
}

export function createCraftedPlacement({ doc = document, windowRef = window, store, layer, contextActions, createId, getSituation, getRoomObjects = () => [], getSolids = () => [], onStatus = () => {}, onPlaced = () => {} }) {
  const { el, button } = domKit(doc), bar = el("div", "life-place-bar"), note = el("p", "life-place-note");
  const controls = el("div", "life-place-buttons"), turnButton = button("", "🔄 돌리기", () => turn()), bagButton = button("", "가방에 넣기", () => toBag()), stopButton = button("", "취소", () => stop());
  turnButton.dataset.key = "R"; bagButton.dataset.key = "X"; stopButton.dataset.key = "Esc";
  note.setAttribute("role", "status"); controls.append(turnButton, bagButton, stopButton); bar.append(note, controls); bar.hidden = true;
  bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "쿠션 놓을 자리 정하기");
  bar.addEventListener("pointerdown", event => event.stopPropagation());
  doc.body.append(bar);
  let placing = null; // { id, itemId, yaw, moving, placement, problem }
  let sinceCheck = CHECK_SECONDS;

  function start(itemId, piece = null) {
    if (placing) return false;
    placing = { id: piece?.id ?? createId(), itemId, yaw: piece?.yaw ?? 0, moving: piece !== null, placement: null, problem: null };
    bagButton.hidden = !placing.moving;
    bar.hidden = false;
    return true;
  }
  function stop() {
    if (!placing) return false;
    placing = null; bar.hidden = true; layer.showGhost(null);
    return true;
  }
  function turn() { if (placing) placing.yaw = (placing.yaw + 45) % 360; }
  function toBag() {
    if (!placing?.moving) return;
    const { id, itemId } = placing, result = store.takeBack({ requestId: createId(), placementId: id });
    stop();
    onStatus(result.ok ? `${lifeItemName(itemId)}을 가방에 넣었어요.` : "가방에 넣지 못했어요.");
  }
  function putDown() {
    if (!placing?.placement) return false;
    if (placing.problem) { onStatus(CRAFTED_ERRORS[placing.problem] ?? FURNITURE_ERRORS.INVALID_LAYOUT); return false; }
    const { itemId, placement } = placing, result = store.place({ requestId: createId(), placement });
    if (!result.ok) { onStatus(CRAFTED_ERRORS[result.code] ?? "놓지 못했어요. 쿠션은 가방에 그대로 있어요."); if (result.code === "NOT_ENOUGH") stop(); return false; }
    stop();
    onPlaced({ itemId, moved: result.receipt.moved });
    return true;
  }
  /** The saved furniture of the room goes first: a piece it now stands on goes back into the bag. */
  function makeRoom(placements) {
    const roomObjects = getRoomObjects();
    if (!roomObjects.length) return;
    const taken = placements.filter(piece => craftedPlacementError(piece, { roomObjects }));
    for (const { id } of taken) store.takeBack({ requestId: createId(), placementId: id });
    if (taken.length) onStatus("새로 놓인 가구와 겹친 쿠션을 가방에 넣었어요.");
  }
  const onKey = event => {
    if (!placing || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    const act = { KeyR: turn, KeyX: placing.moving ? toBag : null, Escape: stop }[event.code];
    if (!act || getSituation().blocked) return;
    event.preventDefault(); event.stopPropagation(); act();
  };
  windowRef.addEventListener("keydown", onKey, true);
  // While the mouse is locked the browser keeps the first Escape for itself: the page only hears that the lock is gone.
  const onLockChange = () => { if (placing && !doc.pointerLockElement && doc.hasFocus()) stop(); };
  doc.addEventListener("pointerlockchange", onLockChange);

  return Object.freeze({
    get active() { return placing !== null; },
    get status() { return placing && { ...placing }; },
    stop,
    /** `mine`: the player is in their own room. Returns the nearest piece that can be moved, for its label. */
    update(dt, mine) {
      const situation = getSituation();
      if (!mine) sinceCheck = CHECK_SECONDS;
      else if (!situation.blocked && (sinceCheck += dt) >= CHECK_SECONDS) { sinceCheck = 0; makeRoom(store.state.placements); }
      const { placements } = store.state;
      if (placing && (!mine || situation.blocked)) stop();
      if (placing?.moving && !placements.some(({ id }) => id === placing.id)) stop(); // taken away in another tab
      layer.show(placements, { visible: mine, without: placing?.moving ? placing.id : null });
      if (!mine || situation.blocked) { contextActions.set(PLACE_ACTION_ID, null); contextActions.set(MOVE_ACTION_ID, null); return null; }
      if (placing) {
        const { position, forward } = situation, point = { x: position.x + forward.x * AHEAD, z: position.z + forward.z * AHEAD };
        placing.placement = craftedPlacementAt({ id: placing.id, itemId: placing.itemId, point, yaw: placing.yaw });
        placing.problem = placementProblem(placing.placement, { crafted: placements, roomObjects: getRoomObjects(), solids: getSolids(), feet: position });
        layer.showGhost(placing.placement, !placing.problem);
        const text = placing.problem ? CRAFTED_ERRORS[placing.problem] ?? CRAFTED_ERRORS.INVALID_LAYOUT : placing.placement.surface === "bed" ? "침대 위에 놓을 수 있어요." : "여기에 놓을 수 있어요. 걸어서 자리를 옮겨 보세요.";
        if (note.textContent !== text) note.textContent = text;
        bar.dataset.free = String(!placing.problem);
        contextActions.set(MOVE_ACTION_ID, null);
        contextActions.set(PLACE_ACTION_ID, { id: PLACE_ACTION_ID, icon: "🛋️", label: placing.problem ? "여기엔 놓을 수 없어요" : "여기에 놓기", shortcut: "F", priority: PLACING_PRIORITY, distance: 0, pressed: false, trigger: putDown });
        return null;
      }
      let near = null;
      for (const piece of placements) { const distance = flat(situation.position, piece); if (distance <= MOVE_REACH && (!near || distance < near.distance)) near = { piece, distance }; }
      contextActions.set(MOVE_ACTION_ID, near && { id: MOVE_ACTION_ID, icon: "🛋️", label: "쿠션 옮기기", shortcut: "F", priority: MOVE_PRIORITY, distance: near.distance, pressed: false, trigger: () => start(near.piece.itemId, near.piece) });
      contextActions.set(PLACE_ACTION_ID, store.held(LIFE_ITEM.CUSHION) ? { id: PLACE_ACTION_ID, icon: "🛋️", label: "쿠션 놓기", shortcut: "F", priority: PLACE_PRIORITY, distance: 0, pressed: false, trigger: () => start(LIFE_ITEM.CUSHION) } : null);
      return near?.piece ?? null;
    },
    dispose() { stop(); windowRef.removeEventListener("keydown", onKey, true); doc.removeEventListener("pointerlockchange", onLockChange); contextActions.clear(PLACE_ACTION_ID); contextActions.clear(MOVE_ACTION_ID); bar.remove(); }
  });
}

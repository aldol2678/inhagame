// Gathering in the world: walk up to a resource, hold, and exactly one harvest comes of it or none.
//
// The resource that may be worked on is offered in the shared F slot. Holding starts one attempt; the attempt
// alone counts the time and asks the ledger once. Whatever takes the player away from the resource ends the
// attempt first, and an ended attempt has nothing left to give.
import { ACTIVITY_ATTEMPT_STATE as STATE } from "../activity/activity-contract.js";
import { createHarvestAttempts } from "./harvest-attempt.js";
import { HOLD_SOURCE } from "./hold-input.js";
import { LIFE_NODE_KIND, LIFE_NODES } from "./life-loop-places.js";
import { accountRefusal } from "./life-loop-words.js";

export const GATHER_ACTION_ID = "life-gather";
// Below people, vehicles, seats, the guestbook and fishing; above watching a duck.
export const GATHER_PRIORITY = 210;
const HELD_PRIORITY = 1000; // while holding, the slot stays with the resource, whoever walks past
const REGROWING_PRIORITY = 90; // only information, so everything else goes first
const MAY_DRIFT = .3;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const HARVEST_END_TEXT = Object.freeze({
  MOVED: "움직여서 채집을 멈췄어요.", LEFT: "자원에서 멀어져 채집을 멈췄어요.", AIRBORNE: "점프해서 채집을 멈췄어요.", VIEW_CHANGED: "시점이 바뀌어 채집을 멈췄어요.",
  RELEASED: "손을 떼서 채집을 멈췄어요. 끝날 때까지 누르고 있어 주세요.", FRAME_GAP: "화면이 잠시 멈춰서 채집을 멈췄어요. 다시 눌러 주세요.",
  OTHER_ACTION: "다른 동작을 시작해 채집을 멈췄어요.",
  POINTER_CANCELLED: "터치가 끊겨서 채집을 멈췄어요. 다시 눌러 주세요.", SCREEN_TURNED: "화면이 돌아가 채집을 멈췄어요. 다시 눌러 주세요.",
  EFFECT_CHANGED: "기술이 바뀌어 채집을 멈췄어요. 다시 눌러 주세요.",
  NODE_EMPTY: "이미 채집한 자리예요. 다시 이용할 수 있을 때까지 기다려 주세요.", BAG_FULL: "가방이 가득 찼어요. 작업대에서 재료를 써 보세요.",
  ATTEMPT_REPLACED: "다른 기기에서 채집을 시작해서 이번 채집은 담지 않았어요.", ATTEMPT_EXPIRED: "채집이 너무 오래 걸려서 담지 못했어요. 다시 눌러 주세요.", TOO_EARLY: "채집 시간이 모자랐어요. 다시 눌러 주세요.",
  NO_ROOM_FOR_BONUS: "보너스까지 담을 자리가 없어요. 자원과 보너스 차례는 그대로이니 재료를 먼저 써 보세요."
});

export function createLifeLoopGathering({ store, view, tool, contextActions, getSituation, holdSource, facePoint = () => {}, applyPose = () => {}, basketPoint, createId, now = store.now,
  onStatus = () => {}, onGain = () => {}, onHold = () => {} }) {
  let start = null, near = null;

  function letGo(node) { start = null; tool.hide(); view.shake(node.nodeId, false); onHold(null); }
  const attempts = createHarvestAttempts({
    createId,
    settle: request => store.settleHarvest(request),
    onSettling: letGo,
    onEnd(outcome) {
      const { node } = outcome;
      if (start) letGo(node);
      if (outcome.state === STATE.SUCCEEDED) {
        view.flyBits(node.nodeId, basketPoint());
        onGain({ node, ...outcome.receipt });
      } else {
        const text = HARVEST_END_TEXT[outcome.code] ?? accountRefusal(outcome.code);
        if (text) onStatus(text);
      }
    }
  });

  const nodeInReach = situation => nearestNode(store, situation.position);

  function begin() {
    // Somebody using a switch or a screen reader presses once to start and once more to stop.
    if (attempts.active) { if (attempts.source === HOLD_SOURCE.ASSIST) attempts.cancel("STOPPED"); return false; }
    // Asked again here: the slot may still show what was true a frame ago.
    const situation = getSituation(), target = situation.blocked || !situation.grounded ? null : nodeInReach(situation);
    if (!target?.ready) return false;
    const node = store.nodeRule(target.node.nodeId); // what was learned counts from here to the end of this harvest
    const attemptId = attempts.begin(node, holdSource());
    if (!attemptId) return false;
    // An account's server times the work from here. When it refuses, the work stops instead of ending in nothing.
    store.beginHarvest?.({ attemptId, nodeId: node.nodeId })?.then(answer => { if (!answer.ok && attempts.id === attemptId) attempts.cancel(answer.code); });
    start = { x: situation.position.x, z: situation.position.z, firstPerson: situation.firstPerson, settled: !situation.moving };
    facePoint(node.position);
    tool.show(node.kind, node.holdMs);
    view.shake(node.nodeId, true);
    onHold({ node, progress: 0 });
    return true;
  }
  function reasonToStop(situation, node) {
    if (situation.blocked) return situation.blocked;
    if (!situation.grounded) return "AIRBORNE";
    if (situation.firstPerson !== start.firstPerson) return "VIEW_CHANGED";
    // Pressing while still walking is fine as long as the player then stands still.
    if (!situation.moving) start.settled = true;
    if (start.settled && situation.moving || flat(situation.position, start) > MAY_DRIFT) return "MOVED";
    return flat(situation.position, node.position) > node.reach + MAY_DRIFT ? "LEFT" : null;
  }
  function offer(situation) {
    near = situation.blocked ? null : nodeInReach(situation);
    if (attempts.active) {
      contextActions.set(GATHER_ACTION_ID, { id: GATHER_ACTION_ID, icon: attempts.node.toolIcon, label: `${attempts.node.verb} 중…`, compactLabel: `${attempts.node.verb} 중…`, shortcut: "F", priority: HELD_PRIORITY, distance: 0, pressed: true, trigger: begin });
    } else if (attempts.settling) {
      const label = "가방에 담는 중…";
      contextActions.set(GATHER_ACTION_ID, near && { id: GATHER_ACTION_ID, icon: attempts.settling.toolIcon, label, compactLabel: "담는 중…", shortcut: "F", priority: GATHER_PRIORITY, distance: near.distance, pressed: false, disabled: true, trigger: () => false });
    } else if (!near) contextActions.set(GATHER_ACTION_ID, null);
    else if (near.ready) {
      contextActions.set(GATHER_ACTION_ID, { id: GATHER_ACTION_ID, icon: near.node.toolIcon, label: `${near.node.verb} (길게)`, compactLabel: `${near.node.verb} 꾹`, shortcut: "F", priority: GATHER_PRIORITY, distance: near.distance, pressed: false, trigger: begin });
    } else {
      const seconds = Math.max(1, Math.ceil((store.nodeReadyAt(near.node.nodeId) - now()) / 1000));
      const hard = near.node.kind === LIFE_NODE_KIND.LOG || near.node.kind === LIFE_NODE_KIND.ORE;
      contextActions.set(GATHER_ACTION_ID, { id: GATHER_ACTION_ID, icon: hard ? "⌛" : "🌱", label: `${hard ? "다시 준비 중" : "다시 자라는 중"} ${seconds}초`, compactLabel: `${seconds}초 뒤 다시`, shortcut: "F", priority: REGROWING_PRIORITY, distance: near.distance, pressed: false, disabled: true, trigger: () => false });
    }
  }
  return Object.freeze({
    get active() { return attempts.active; },
    get near() { return near; },
    /** True while the F slot belongs to something that has to be held. */
    isHoldAction: () => contextActions.active?.id === GATHER_ACTION_ID && contextActions.active.disabled !== true,
    release(source, reason) { if (attempts.active && attempts.source === source) attempts.cancel(reason); },
    cancel(reason) { return attempts.cancel(reason) !== null; },
    update(dt) {
      const situation = getSituation();
      if (attempts.active) {
        const node = attempts.node, reason = reasonToStop(situation, node);
        if (reason) attempts.cancel(reason);
        else if (!attempts.advance(dt * 1000)) { applyPose(tool.update(dt)); onHold({ node, progress: attempts.progress }); }
      }
      const at = now();
      for (const node of LIFE_NODES) view.setGrowth(node.nodeId, growth(store.nodeReadyAt(node.nodeId), store.nodeRegrowMs(node.nodeId), at));
      offer(situation);
      return situation;
    },
    dispose() { attempts.cancel("DISPOSED"); contextActions.clear(GATHER_ACTION_ID); }
  });
}
/** The resource within reach, or within `within`: a ready one first, then the nearest. */
export function nearestNode(store, position, within = null) {
  let best = null;
  for (const node of LIFE_NODES) {
    if (!node.enabled) continue;
    const distance = flat(position, node.position), ready = store.nodeReady(node.nodeId);
    if (distance <= (within ?? node.reach) && (!best || ready > best.ready || ready === best.ready && distance < best.distance)) best = { node, distance, ready };
  }
  return best;
}
/** 1 when it can be harvested, otherwise how far it has grown back. */
export const growth = (readyAt, regrowMs, at) => readyAt <= at ? 1 : Math.max(0, Math.min(.99, 1 - (readyAt - at) / regrowMs));

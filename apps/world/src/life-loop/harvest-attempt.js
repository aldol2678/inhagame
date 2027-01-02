// One harvest at a time, from pressing to exactly one end. Pure: no clock, no input, no scene.
//
// Time only passes while frames are drawn and never more than STEP_MS at once, so a stalled page cannot
// finish a harvest by itself. The rule of the resource is taken once, at the start: the bar, the movement and the
// ledger all go by the time this harvest was begun with. A longer gap between two frames ends the attempt: nobody can tell whether the
// button was still down. Whoever ends it first wins; every later finish, release or cancel finds nothing to end.
//
// A ledger on a server answers later. Then the work itself is over: the hands are free, nothing can cancel it
// any more, and the next harvest waits until this one has its answer.
import { ACTIVITY_ATTEMPT_STATE as STATE, assertActivityStateTransition } from "../activity/activity-contract.js";
import { isPending } from "./life-loop-ledger.js";

export const HARVEST_STEP_MS = 100;
export const HARVEST_GAP_MS = 1500;

export function createHarvestAttempts({ settle, createId, onEnd = () => {}, onSettling = () => {} }) {
  if (typeof settle !== "function" || typeof createId !== "function") throw new TypeError("Harvest attempts need settle and createId");
  let attempt = null, settling = null;
  const move = (one, next) => { assertActivityStateTransition(one.state, next); one.state = next; };

  function end(state, details, ended = attempt) {
    move(ended, state);
    // Before anything outside hears of it, so that nothing it does can end this one again.
    if (ended === settling) settling = null; else attempt = null;
    const outcome = Object.freeze({ attemptId: ended.attemptId, node: ended.node, source: ended.source, state, receipt: null, code: null, ...details });
    onEnd(outcome);
    return outcome;
  }
  const answered = (result, ended) => result?.ok ? end(STATE.SUCCEEDED, { receipt: result.receipt }, ended)
    : end(STATE.FAILED, { code: result?.onlyBonus ? "NO_ROOM_FOR_BONUS" : result?.code ?? "UNKNOWN" }, ended);
  return Object.freeze({
    get active() { return attempt !== null; },
    get id() { return attempt?.attemptId ?? null; },
    /** The resource whose harvest still waits for its answer. */
    get settling() { return settling?.node ?? null; },
    get node() { return attempt?.node ?? null; },
    get source() { return attempt?.source ?? null; },
    get progress() { return attempt ? Math.min(1, attempt.elapsedMs / attempt.node.holdMs) : 0; },
    /** `node` as it is worked on now: with the hold and regrow times of what the player has learned. */
    begin(node, source) {
      if (attempt || settling || !(node?.holdMs > 0)) return null;
      attempt = { attemptId: createId(), node, source, elapsedMs: 0, state: STATE.CREATED };
      move(attempt, STATE.ACTIVE);
      return attempt.attemptId;
    },
    /** Null while it goes on, otherwise how it ended; a harvest that waits for its answer has no end yet, only `settling`. */
    advance(frameMs) {
      if (!attempt) return null;
      if (!(frameMs >= 0) || frameMs > HARVEST_GAP_MS) return end(STATE.EXPIRED, { code: "FRAME_GAP" });
      attempt.elapsedMs += Math.min(frameMs, HARVEST_STEP_MS);
      if (attempt.elapsedMs < attempt.node.holdMs) return null;
      let result = null;
      const { attemptId, node: { nodeId, holdMs, regrowMs } } = attempt;
      try { result = settle({ attemptId, nodeId, rule: { holdMs, regrowMs } }); }
      catch (error) { console.warn("Life loop harvest could not be settled:", error); }
      if (!isPending(result)) return answered(result);
      const waits = settling = attempt;
      attempt = null;
      onSettling(waits.node);
      result.then(answer => answered(answer, waits), error => { console.warn("Life loop harvest got no answer:", error); answered(null, waits); });
      return Object.freeze({ attemptId, node: waits.node, settling: true });
    },
    cancel(code) { return attempt ? end(STATE.CANCELLED, { code }) : null; }
  });
}

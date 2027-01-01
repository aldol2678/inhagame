// One harvest at a time, from pressing to exactly one end. Pure: no clock, no input, no scene.
//
// Time only passes while frames are drawn and never more than STEP_MS at once, so a stalled page cannot
// finish a harvest by itself. The rule of the resource is taken once, at the start: the bar, the movement and the
// ledger all go by the time this harvest was begun with. A longer gap between two frames ends the attempt: nobody can tell whether the
// button was still down. Whoever ends it first wins; every later finish, release or cancel finds nothing to end.
import { ACTIVITY_ATTEMPT_STATE as STATE, assertActivityStateTransition } from "../activity/activity-contract.js";

export const HARVEST_STEP_MS = 100;
export const HARVEST_GAP_MS = 1500;

export function createHarvestAttempts({ settle, createId, onEnd = () => {} }) {
  if (typeof settle !== "function" || typeof createId !== "function") throw new TypeError("Harvest attempts need settle and createId");
  let attempt = null;
  const move = next => { assertActivityStateTransition(attempt.state, next); attempt.state = next; };

  function end(state, details) {
    const ended = attempt;
    move(state);
    attempt = null; // before anything outside hears of it, so that nothing it does can end this one again
    const outcome = Object.freeze({ attemptId: ended.attemptId, node: ended.node, source: ended.source, state, receipt: null, code: null, ...details });
    onEnd(outcome);
    return outcome;
  }
  return Object.freeze({
    get active() { return attempt !== null; },
    get node() { return attempt?.node ?? null; },
    get source() { return attempt?.source ?? null; },
    get progress() { return attempt ? Math.min(1, attempt.elapsedMs / attempt.node.holdMs) : 0; },
    /** `node` as it is worked on now: with the hold and regrow times of what the player has learned. */
    begin(node, source) {
      if (attempt || !(node?.holdMs > 0)) return null;
      attempt = { attemptId: createId(), node, source, elapsedMs: 0, state: STATE.CREATED };
      move(STATE.ACTIVE);
      return attempt.attemptId;
    },
    /** Null while it goes on, otherwise how it ended. */
    advance(frameMs) {
      if (!attempt) return null;
      if (!(frameMs >= 0) || frameMs > HARVEST_GAP_MS) return end(STATE.EXPIRED, { code: "FRAME_GAP" });
      attempt.elapsedMs += Math.min(frameMs, HARVEST_STEP_MS);
      if (attempt.elapsedMs < attempt.node.holdMs) return null;
      let result = null;
      const { attemptId, node: { nodeId, holdMs, regrowMs } } = attempt;
      try { result = settle({ attemptId, nodeId, rule: { holdMs, regrowMs } }); }
      catch (error) { console.warn("Life loop harvest could not be settled:", error); }
      return result?.ok ? end(STATE.SUCCEEDED, { receipt: result.receipt }) : end(STATE.FAILED, { code: result?.onlyBonus ? "NO_ROOM_FOR_BONUS" : result?.code ?? "UNKNOWN" });
    },
    cancel(code) { return attempt ? end(STATE.CANCELLED, { code }) : null; }
  });
}

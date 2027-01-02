// The ledger the yard, the hands and the panels ask: the one of the signed-in account, or this device's trial.
//
// Who plays without an account practises in the trial ledger of this device. Who signs in gets the account's own,
// from the server, and only that: the trial record is neither read nor sent nor mixed in, and it is still there
// for the next visit without an account. While the account's ledger is on its way nothing is settled anywhere;
// a server that has the feature switched off leaves the trial, which then says that it stays on this device.
//
// The trial answers at once, the account after a moment. `whenSettled` lets a view treat both alike.
import { createLifeReader, freezeLife, freshLifeState } from "./life-loop-store.js";

export const LIFE_KEPT = Object.freeze({ DEVICE: "DEVICE", MEMORY: "MEMORY", ACCOUNT: "ACCOUNT", LOADING: "LOADING", OFFLINE: "OFFLINE" });
const LOAD_AGAIN_MS = Object.freeze([3000, 8000, 20_000, 60_000]);
const COMMANDS = ["craft", "contribute", "place", "setPostcard", "takeBack", "learn", "unlearn", "acceptQuest", "reportQuest", "acceptDaily", "reportDaily", "settleHarvest"];

/** Goes on with a result that is there already, or with one that is still asked for. */
export const whenSettled = (result, next) => typeof result?.then === "function" ? result.then(next) : next(result);
export const isPending = result => typeof result?.then === "function";

/** `openAccount({ userId, isCurrent, onChange })` gives the ledger of an account, or null without a connection. */
export function createLifeLoopLedger({ trial, openAccount = () => null, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const listeners = new Set();
  let account = null, userId = null, closed = false, tries = 0, timer = null, waiting = null, disposed = false;

  function tell(change) {
    for (const listener of [...listeners]) try { listener(change); } catch (error) { console.warn("Life loop listener failed:", error); }
  }
  const offTrial = trial.subscribe(change => { if (!account) tell(change); });
  const where = () => account ? account.loaded ? "ACCOUNT" : "LOADING" : "TRIAL";
  const current = () => account ? account.loaded ? account.state : waiting : trial.state;
  const clock = () => account ? account.now() : trial.now();
  const moved = () => tell({ type: "LEDGER", receipt: null, undone: 0 });

  function drop() {
    clearTimer(timer); timer = null;
    account?.dispose(); account = null; closed = false; tries = 0; waiting = null;
  }
  async function load(mine) {
    const outcome = await mine.refresh();
    if (disposed || account !== mine || outcome === "OPEN") return;
    if (outcome === "CLOSED") { drop(); closed = true; moved(); return; }
    clearTimer(timer);
    timer = setTimer(() => { if (account === mine && !mine.loaded) void load(mine); }, LOAD_AGAIN_MS[Math.min(tries++, LOAD_AGAIN_MS.length - 1)]);
  }
  /** Who is signed in now, or null. The same account again changes nothing. */
  function setAccount(next) {
    if (disposed || next === userId) return;
    drop(); userId = next;
    if (next) {
      account = openAccount({ userId: next, isCurrent: () => !disposed && userId === next, onChange: change => tell(change) });
      if (account) { waiting = freezeLife(freshLifeState(now())); void load(account); }
    }
    moved();
  }
  const loading = { ok: false, code: "LOADING" };
  const command = name => request => where() === "LOADING" ? loading : (account ?? trial)[name](request);

  return Object.freeze({
    get state() { return current(); },
    get persistent() { return account ? true : trial.persistent; },
    get kept() { const at = where(); return at === "LOADING" ? LIFE_KEPT.LOADING : at === "ACCOUNT" ? account.connected ? LIFE_KEPT.ACCOUNT : LIFE_KEPT.OFFLINE : trial.persistent ? LIFE_KEPT.DEVICE : LIFE_KEPT.MEMORY; },
    /** Signed in, but the server keeps no life RPG yet. */
    get closed() { return closed; },
    get userId() { return userId; },
    ...createLifeReader(current, clock),
    now: clock,
    ...Object.fromEntries(COMMANDS.map(name => [name, command(name)])),
    /** Only the server times an account's harvest; the trial has nothing to announce. */
    beginHarvest: request => account ? account.loaded ? account.beginHarvest(request) : Promise.resolve(loading) : null,
    sell: request => where() === "LOADING" ? loading : account ? account.sell(request) : { ok: false, code: "ACCOUNT_ONLY" },
    chooseGoal: goal => where() !== "LOADING" && (account ?? trial).chooseGoal(goal),
    track: id => where() !== "LOADING" && (account ?? trial).track(id),
    observeDay: () => where() !== "LOADING" && (account ?? trial).observeDay(),
    /** Only the trial can be started over by hand. */
    get canReset() { return !account; },
    reset() { if (!account) trial.reset(); },
    /** What another device of the account did meanwhile. */
    refresh() { if (account) void (account.loaded ? account.refresh() : load(account)); },
    setAccount,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() { disposed = true; drop(); offTrial(); trial.dispose(); listeners.clear(); }
  });
}

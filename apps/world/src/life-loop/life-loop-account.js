// The life loop's ledger of one signed-in account. The server keeps it; this module asks and shows the answers.
//
// It is the only module of the life loop that speaks to a server, and these four functions are all it asks.
// It sends wishes ("craft this recipe") and never results: yields, costs, XP, prices and limits are the server's.
//
// Every wish carries a key. While no answer comes it is sent again under the same key, which the server
// settles once, however often it arrives. When all tries stay without an answer nobody here knows whether it
// happened: the same wish pressed again then goes out under the old key, and the next answer shows the truth.
import { applyGoal, applyTrack, freezeLife, freshLifeState, readLifeState } from "./life-loop-store.js";
import { dayKey } from "./life-rpg-quests.js";

export const LIFE_RPC = Object.freeze({
  READ: "get_my_world_life_rpg_v1", BEGIN: "start_my_world_life_rpg_harvest_v1", ACT: "act_my_world_life_rpg_v1", SELL: "sell_my_world_life_rpg_item_v1"
});
export const LIFE_ANSWER_MS = 8000;
export const LIFE_RETRY_MS = Object.freeze([600, 2000]);
const EARLY_TRIES = 4, EARLY_MARGIN_MS = 40;
const KNOWN_ERRORS = new Set(["PERMANENT_ACCOUNT_REQUIRED", "ACCOUNT_UNAVAILABLE"]);
const MISSING = "PGRST202"; // the migration is not there yet: the same as closed
const ASK_AGAIN = new Set([401, 408, 429]);
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isRecord = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** What the buyer pays and how much room is left, or null when nothing is bought (or the answer makes no sense). */
function readMarket(raw) {
  if (!isRecord(raw) || typeof raw.shopId !== "string" || typeof raw.name !== "string" || ![raw.dailyCap, raw.weeklyCap, raw.soldToday, raw.soldThisWeek].every(isCount) || !Array.isArray(raw.prices)) return null;
  const prices = raw.prices.filter(entry => typeof entry?.itemId === "string" && isCount(entry.unitPrice) && entry.unitPrice > 0 && isCount(entry.priceVersion))
    .map(({ itemId, unitPrice, priceVersion }) => ({ itemId, unitPrice, priceVersion }));
  const { shopId, name, dailyCap, weeklyCap, day, weekFrom, soldToday, soldThisWeek } = raw;
  return { shopId, name, dailyCap, weeklyCap, day, weekFrom, soldToday, soldThisWeek, prices };
}

/**
 * `client` is the signed-in connection, `isCurrent` whether this account is still the one that plays. Nothing is
 * sent, and no answer is taken, for an account that has left.
 */
export function createLifeLoopAccount({ client, isCurrent = () => true, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout, onChange = () => {} }) {
  let disposed = false, connected = true, loaded = false, revision = -1, server = freshLifeState(now()), state = freezeLife(structuredClone(server));
  let offset = 0, bestTrip = Infinity, seenDay = null, tail = Promise.resolve(), reading = null, open = null;
  let notes = []; // choices that are on the screen already and not yet confirmed
  const begun = new Map(), answered = new Set();
  const current = () => !disposed && isCurrent();
  const pause = ms => new Promise(resolve => setTimer(resolve, ms));
  const clock = () => now() + offset;

  /** One after the other, in the order they were wished. */
  function enqueue(task) {
    const result = tail.then(task);
    tail = result.then(() => {}, () => {});
    return result;
  }
  function within(ms, promise) {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => { timer = setTimer(() => reject(new Error("NO_ANSWER")), ms); })]).finally(() => clearTimer(timer));
  }
  /** { data, trip } or { code }. Only "NO_ANSWER" leaves open what happened. */
  async function ask(name, args) {
    for (let attempt = 0; ; attempt++) {
      if (!current()) return { code: "ACCOUNT_CHANGED" };
      const sent = now();
      let answer;
      try { answer = await within(LIFE_ANSWER_MS, Promise.resolve(client.rpc(name, args))); } catch (error) { answer = { error, status: 0 }; }
      if (!current()) return { code: "ACCOUNT_CHANGED" };
      if (!answer?.error) { connected = true; return { data: answer?.data, trip: now() - sent }; }
      const { error, status = 0 } = answer;
      if (error.code === MISSING) return { code: "CLOSED" };
      if (KNOWN_ERRORS.has(error.message)) return { code: error.message };
      // Refused as a whole: a transaction that failed has changed nothing.
      if (status >= 400 && status < 500 && !ASK_AGAIN.has(status)) return { code: "UNAVAILABLE" };
      if (attempt >= LIFE_RETRY_MS.length) { connected = false; return { code: "NO_ANSWER" }; }
      await pause(LIFE_RETRY_MS[attempt]);
    }
  }
  function draw() {
    const draft = structuredClone(server), at = clock();
    notes = notes.filter(note => !note.done);
    for (const { type, value } of notes) type === "GOAL" ? applyGoal(draft, value) : applyTrack(draft, value, at);
    const before = JSON.stringify(state);
    if (before !== JSON.stringify(draft)) state = freezeLife(draft);
  }
  /** Takes the state of an answer. An older one than is known already is not news. */
  function take(raw, trip) {
    if (!isRecord(raw) || !isCount(raw.revision) || !Number.isFinite(raw.serverNow)) return false;
    const measured = raw.serverNow - (now() - trip / 2);
    // The quickest answer tells the time best; a clock that was set meanwhile overrules it.
    if (trip <= bestTrip || Math.abs(measured - offset) > trip + 1000) { offset = measured; bestTrip = trip; }
    if (raw.revision < revision) return true;
    revision = raw.revision; loaded = true; seenDay = dayKey(raw.serverNow);
    server = { ...readLifeState(JSON.stringify(raw), raw.serverNow), market: readMarket(raw.market) };
    draw();
    return true;
  }
  /** Turns an answer into what a view gets: the same shapes the ledger of this device gives. */
  function result(type, answer, id) {
    if (answer.code) return { ok: false, code: answer.code };
    const { data, trip } = answer;
    if (!isRecord(data) || data.state !== undefined && !take(data.state, trip)) return { ok: false, code: "UNAVAILABLE" };
    const { ok, state: _, ...rest } = data;
    if (ok !== true) { onChange({ type: "REFUSED", receipt: null, undone: 0 }); return { ok: false, ...rest, code: typeof rest.code === "string" ? rest.code : "UNAVAILABLE" }; }
    // Settled by an earlier try of this same press: the player has not been told yet, so it is news.
    const replayed = rest.replayed === true && answered.has(id);
    if (id) answered.add(id);
    onChange({ type, receipt: rest.receipt ?? null, undone: 0 });
    return { ...rest, ok: true, replayed };
  }
  const ready = () => current() && loaded;
  const refusal = () => ({ ok: false, code: current() ? "LOADING" : "ACCOUNT_CHANGED" });

  /** `about` is what makes two presses the same wish. */
  async function settle(type, requestId, about, send) {
    const print = JSON.stringify([type, about]), id = open?.print === print ? open.id : requestId;
    open = { print, id };
    const answer = await send(id);
    if (answer.code !== "NO_ANSWER") open = null;
    return result(type, answer, id);
  }
  const act = (type, requestId, payload, about = payload) => !ready() ? Promise.resolve(refusal())
    : enqueue(() => settle(type, requestId, about, id => ask(LIFE_RPC.ACT, { p_request_id: id, p_type: type, p_payload: payload })));

  /** Shown at once and sent behind it; when the server says no, its state puts it right. */
  function note(type, value, change, payload) {
    if (!ready() || !change(structuredClone(state))) return false;
    const entry = { type, value, done: false };
    notes.push(entry);
    draw();
    onChange({ type, receipt: null, undone: 0 });
    // No receipt is kept for a choice, so its key only has to be one.
    enqueue(async () => {
      const answer = await ask(LIFE_RPC.ACT, { p_request_id: globalThis.crypto.randomUUID(), p_type: type, p_payload: payload });
      entry.done = true;
      if (isRecord(answer.data)) take(answer.data.state, answer.trip);
      draw();
      onChange({ type: "NOTED", receipt: null, undone: 0 });
    });
    return true;
  }
  async function read() {
    const answer = await ask(LIFE_RPC.READ, {}), { data } = answer;
    if (answer.code) { if (loaded) onChange({ type: "REFUSED", receipt: null, undone: 0 }); return answer.code; }
    if (data?.ok !== true) return data?.code === "CLOSED" ? "CLOSED" : "UNAVAILABLE";
    if (!take(data.state, answer.trip)) return "UNAVAILABLE";
    onChange({ type: "READ", receipt: null, undone: 0 });
    return "OPEN";
  }
  /** "OPEN", or why not: "CLOSED", "NO_ANSWER", "ACCOUNT_CHANGED", … Asked twice at once it is read once. */
  const refresh = () => reading ??= enqueue(read).finally(() => { reading = null; });

  return Object.freeze({
    get state() { return state; },
    get loaded() { return loaded; },
    get connected() { return connected; },
    now: clock,
    refresh,
    /** Tells the server that a harvest begins. It alone measures how long the work really took. */
    beginHarvest({ attemptId, nodeId }) {
      if (!ready()) return Promise.resolve(refusal());
      const asked = enqueue(async () => result("BEGIN", await ask(LIFE_RPC.BEGIN, { p_attempt_id: attemptId, p_node_id: nodeId }), null));
      begun.set(attemptId, asked);
      if (begun.size > 8) begun.delete(begun.keys().next().value);
      return asked;
    },
    async settleHarvest({ attemptId, nodeId }) {
      const start = await (begun.get(attemptId) ?? refusal());
      begun.delete(attemptId);
      if (!start.ok) return start;
      for (let attempt = 1; ; attempt++) {
        const settled = await act("HARVEST", attemptId, { nodeId }, { attemptId }); // every attempt is a wish of its own
        // The start was long on its way: the server's clock has not seen the whole of the work yet.
        if (settled.code !== "TOO_EARLY" || attempt === EARLY_TRIES) return settled;
        await pause(Math.min(3000, Math.max(0, settled.remainingMs ?? 0)) + EARLY_MARGIN_MS);
      }
    },
    craft: ({ requestId, recipeId }) => act("CRAFT", requestId, { recipeId }),
    contribute: ({ requestId, itemId, quantity }) => act("CONTRIBUTE", requestId, { itemId, quantity }),
    place: ({ requestId, placement }) => act("PLACE", requestId, { placement }),
    setPostcard: ({ requestId, placementId, postcardId }) => act("POSTCARD", requestId, { placementId, postcardId }),
    takeBack: ({ requestId, placementId }) => act("TAKE_BACK", requestId, { placementId }),
    learn: ({ requestId, techniqueId }) => act("LEARN", requestId, { techniqueId }),
    unlearn: ({ requestId, skillId }) => act("UNLEARN", requestId, { skillId }),
    acceptQuest: ({ requestId, questId }) => act("ACCEPT", requestId, { questId }),
    reportQuest: ({ requestId, questId, acceptedAt }) => act("REPORT", requestId, { questId, acceptedAt }),
    acceptDaily: ({ requestId, questId, day }) => act("ACCEPT_DAILY", requestId, { questId, day }),
    reportDaily: ({ requestId, questId, day }) => act("REPORT_DAILY", requestId, { questId, day }),
    sell({ requestId, shopId, itemId, quantity, priceVersion }) {
      if (!ready()) return Promise.resolve(refusal());
      const about = { shopId, itemId, quantity, priceVersion };
      return enqueue(() => settle("SELL", requestId, about, id => ask(LIFE_RPC.SELL, { p_request_id: id, p_shop_id: shopId, p_item_id: itemId, p_quantity: quantity, p_price_version: priceVersion })));
    },
    chooseGoal: goal => note("GOAL", goal, draft => applyGoal(draft, goal), { goal }),
    track: id => note("TRACK", id, draft => applyTrack(draft, id, clock()), { id }),
    /** Midnight belongs to the server as well: its state is read again, once, when the day has turned. */
    observeDay() {
      const day = dayKey(clock());
      if (!ready() || seenDay === day) return false;
      seenDay = day;
      void refresh();
      return true;
    },
    dispose() { disposed = true; notes = []; begun.clear(); }
  });
}

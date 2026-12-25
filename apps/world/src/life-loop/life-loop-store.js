// The local ledger of the life loop: a pretend bag, grown-back times, crafted furniture and the rehearsal
// of the community build. It is one entry in this browser's storage. No request leaves the page, and the
// account's coins, inventory, rewards and saved room are neither read nor written here.
//
// It already keeps the rules a server will have to keep. Every change is one transaction under a request
// key: it happens completely or not at all, and the same key again returns the same receipt and changes
// nothing. A refused request changes nothing either and leaves no receipt. The entry is read again before
// each change, so a second tab can neither harvest a plant twice nor spend the same fabric again; what a
// second tab changes shows here as soon as the browser tells of it.
import { INVENTORY_MUTATION_KEY_PATTERN, validateInventoryMutationRequest } from "../collection/inventory-mutation-contract.js";
import { LIFE_GOAL, LIFE_ITEM, LIFE_ITEM_BY_ID, LIFE_ITEM_KIND, LIFE_PROJECT, LIFE_RECIPE_BY_ID, LIFE_STACK_LIMIT, projectStage } from "./life-loop-catalog.js";
import { LIFE_NODE_BY_ID, LIFE_NODES } from "./life-loop-places.js";
import { CRAFTED_PLACEMENT_LIMIT, craftedPlacementError } from "./crafted-furniture-rules.js";

export const LIFE_LOOP_STORAGE_KEY = "inhagame.world.life-loop.local.v1";
export const LIFE_LOOP_VERSION = 1;
export const LIFE_RECEIPT_LIMIT = 160;

const count = (value, limit) => Number.isSafeInteger(value) && value > 0 ? Math.min(value, limit) : 0;
const time = value => Number.isFinite(value) && value > 0 ? value : null;
const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const isGoal = value => Object.values(LIFE_GOAL).includes(value);
const MILESTONES = Object.freeze(["startedAt", "firstHarvestAt", "firstCushionAt", "firstPlacedAt", "projectFinishedAt"]);

export function freshLifeState(now) {
  return {
    version: LIFE_LOOP_VERSION, goal: LIFE_GOAL.BUILD, bag: {}, readyAt: {}, placements: [],
    project: { projectId: LIFE_PROJECT.projectId, stage: LIFE_PROJECT.start.stage, received: { ...LIFE_PROJECT.start.received }, contributed: 0, finishedAt: null },
    milestones: { startedAt: now, firstHarvestAt: null, firstCushionAt: null, firstPlacedAt: null, projectFinishedAt: null },
    receipts: []
  };
}

/** What a stored entry may say. Anything unknown, impossible or broken is dropped, never guessed. */
export function readLifeState(raw, now) {
  let source = null;
  try { source = JSON.parse(raw); } catch { /* not ours any more */ }
  const state = freshLifeState(now);
  if (source?.version !== LIFE_LOOP_VERSION) return state;
  if (isGoal(source.goal)) state.goal = source.goal;
  for (const [itemId, quantity] of Object.entries(record(source.bag))) {
    const held = LIFE_ITEM_BY_ID.get(itemId)?.obtainable ? count(quantity, LIFE_STACK_LIMIT + CRAFTED_PLACEMENT_LIMIT) : 0;
    if (held) state.bag[itemId] = held;
  }
  for (const node of LIFE_NODES) {
    const ready = time(record(source.readyAt)[node.nodeId]);
    // A clock that was set back must not keep a plant away for longer than it takes to grow.
    if (ready && ready > now) state.readyAt[node.nodeId] = Math.min(ready, now + node.regrowMs);
  }
  for (const placement of Array.isArray(source.placements) ? source.placements : []) {
    if (state.placements.length < CRAFTED_PLACEMENT_LIMIT && !state.placements.some(other => other.id === placement?.id) &&
      !craftedPlacementError(placement, { crafted: state.placements })) state.placements.push({ ...placement });
  }
  const project = record(source.project), stage = projectStage(project.stage);
  if (project.projectId === LIFE_PROJECT.projectId && stage) {
    const received = {};
    for (const { itemId, quantity } of stage.requirements) received[itemId] = count(record(project.received)[itemId], quantity);
    state.project = { projectId: LIFE_PROJECT.projectId, stage: stage.number, received, contributed: count(project.contributed, Number.MAX_SAFE_INTEGER), finishedAt: time(project.finishedAt) };
  }
  for (const name of MILESTONES) state.milestones[name] = time(record(source.milestones)[name]) ?? state.milestones[name];
  if (Array.isArray(source.receipts)) state.receipts = source.receipts.filter(entry =>
    typeof entry?.key === "string" && typeof entry.print === "string" && entry.receipt && typeof entry.receipt === "object").slice(-LIFE_RECEIPT_LIMIT);
  return state;
}

const freeze = value => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); }
  return value;
};
const refuse = (code, details = {}) => ({ code, ...details });

export function createLifeLoopStore({ storage = null, now = Date.now, windowRef = null } = {}) {
  const listeners = new Set();
  let persistent = Boolean(storage), lastRaw = null, state = null;

  /** What the entry says now. Not for questions of every frame: a long ledger takes its time to compare. */
  function read() {
    if (persistent) {
      let raw = null;
      try { raw = storage.getItem(LIFE_LOOP_STORAGE_KEY); } catch { persistent = false; }
      if (persistent && (!state || raw !== lastRaw)) { lastRaw = raw; state = freeze(readLifeState(raw, now())); }
    }
    return state ??= freeze(freshLifeState(now()));
  }
  const known = () => state ?? read();
  function write(next) {
    state = freeze(next);
    if (!persistent) return;
    const raw = JSON.stringify(next);
    // Storage that is full or switched off: this visit goes on in memory and says so.
    try { storage.setItem(LIFE_LOOP_STORAGE_KEY, raw); lastRaw = raw; } catch { persistent = false; }
  }
  function tell(change) {
    for (const listener of [...listeners]) try { listener(change); } catch (error) { console.warn("Life loop listener failed:", error); }
  }
  function transact(type, key, request, apply) {
    if (typeof key !== "string" || !INVENTORY_MUTATION_KEY_PATTERN.test(key)) return { ok: false, code: "INVALID_KEY" };
    const current = read(), print = JSON.stringify([type, request]), before = current.receipts.find(entry => entry.key === key);
    if (before) return before.print === print ? { ok: true, replayed: true, receipt: before.receipt } : { ok: false, code: "KEY_REUSED" };
    const draft = structuredClone(current), at = now(), outcome = apply(draft, at);
    if (outcome.code) return { ok: false, ...outcome };
    const receipt = { type, key, at, ...outcome };
    draft.receipts = [...draft.receipts, { key, print, receipt }].slice(-LIFE_RECEIPT_LIMIT);
    write(draft);
    tell({ type, receipt });
    return { ok: true, replayed: false, receipt };
  }
  const add = (draft, itemId, quantity) => { draft.bag[itemId] = (draft.bag[itemId] ?? 0) + quantity; if (!draft.bag[itemId]) delete draft.bag[itemId]; };
  const lacks = (draft, { itemId, quantity }) => (draft.bag[itemId] ?? 0) < quantity;
  const isFull = (draft, { itemId, quantity }) => (draft.bag[itemId] ?? 0) + quantity > LIFE_STACK_LIMIT;

  function settleHarvest({ attemptId, nodeId } = {}) {
    return transact("HARVEST", attemptId, { nodeId }, (draft, at) => {
      const node = LIFE_NODE_BY_ID.get(nodeId);
      if (!node?.enabled) return refuse("UNKNOWN_NODE");
      if ((draft.readyAt[nodeId] ?? 0) > at) return refuse("NODE_EMPTY", { readyAt: draft.readyAt[nodeId] });
      const grant = { itemId: node.itemId, quantity: node.quantity };
      if (isFull(draft, grant)) return refuse("BAG_FULL", { itemId: grant.itemId });
      add(draft, grant.itemId, grant.quantity);
      draft.readyAt[nodeId] = at + node.regrowMs;
      draft.milestones.firstHarvestAt ??= at;
      return { nodeId, nodeVersion: node.version, grants: [grant], readyAt: draft.readyAt[nodeId] };
    });
  }
  function craft({ requestId, recipeId } = {}) {
    return transact("CRAFT", requestId, { recipeId }, (draft, at) => {
      const recipe = LIFE_RECIPE_BY_ID.get(recipeId);
      if (!recipe) return refuse("UNKNOWN_RECIPE");
      const { plan } = validateInventoryMutationRequest({ mutationType: recipe.mutationType, sourceType: "CRAFTING", sourceRef: recipeId, idempotencyKey: requestId, plan: recipe.plan });
      const missing = plan.consumes.filter(entry => lacks(draft, entry));
      if (missing.length) return refuse("NOT_ENOUGH", { itemIds: missing.map(entry => entry.itemId) });
      const full = plan.grants.find(entry => isFull(draft, entry));
      if (full) return refuse("BAG_FULL", { itemId: full.itemId });
      for (const { itemId, quantity } of plan.consumes) add(draft, itemId, -quantity);
      for (const { itemId, quantity } of plan.grants) add(draft, itemId, quantity);
      if (recipe.output.itemId === LIFE_ITEM.CUSHION) draft.milestones.firstCushionAt ??= at;
      return { recipeId, revision: recipe.revision, consumes: plan.consumes, grants: plan.grants };
    });
  }
  function contribute({ requestId, itemId, quantity } = {}) {
    return transact("CONTRIBUTE", requestId, { itemId, quantity }, (draft, at) => {
      const { project } = draft, stage = projectStage(project.stage), required = stage?.requirements.find(entry => entry.itemId === itemId);
      if (project.finishedAt) return refuse("PROJECT_FINISHED");
      if (!required) return refuse("NOT_NEEDED");
      if (!Number.isSafeInteger(quantity) || quantity < 1) return refuse("INVALID_QUANTITY");
      const remaining = required.quantity - (project.received[itemId] ?? 0);
      // More than is needed is refused as a whole, so nobody loses material to a full pile.
      if (quantity > remaining) return refuse(remaining ? "OVER_NEED" : "NOT_NEEDED", { remaining });
      const { plan } = validateInventoryMutationRequest({ mutationType: "CONSUME", sourceType: "ACTIVITY", sourceRef: project.projectId, idempotencyKey: requestId, plan: { consumes: [{ itemId, quantity }] } });
      if (lacks(draft, plan.consumes[0])) return refuse("NOT_ENOUGH", { itemIds: [itemId] });
      add(draft, itemId, -quantity);
      project.received[itemId] = (project.received[itemId] ?? 0) + quantity;
      project.contributed += quantity;
      const stageFinished = stage.requirements.every(entry => project.received[entry.itemId] >= entry.quantity) ? stage.number : null;
      const next = stageFinished ? projectStage(stage.number + 1) : null, projectFinished = Boolean(stageFinished && !next);
      if (next) { project.stage = next.number; project.received = {}; }
      if (projectFinished) { project.finishedAt = at; draft.milestones.projectFinishedAt ??= at; }
      return { projectId: project.projectId, stage: stage.number, itemId, quantity, stageFinished, projectFinished };
    });
  }
  /** A new id takes a piece out of the bag; an id that lies in the room already is moved. */
  function place({ requestId, placement } = {}) {
    return transact("PLACE", requestId, { placement }, (draft, at) => {
      const error = craftedPlacementError(placement, { crafted: draft.placements });
      if (error) return refuse(error);
      const index = draft.placements.findIndex(other => other.id === placement.id);
      if (index >= 0) {
        if (draft.placements[index].itemId !== placement.itemId) return refuse("INVALID_LAYOUT");
        draft.placements[index] = { ...placement };
        return { placement: { ...placement }, moved: true };
      }
      if (draft.placements.length >= CRAFTED_PLACEMENT_LIMIT) return refuse("PLACEMENT_LIMIT");
      if (LIFE_ITEM_BY_ID.get(placement.itemId)?.kind !== LIFE_ITEM_KIND.FURNITURE || lacks(draft, { itemId: placement.itemId, quantity: 1 })) return refuse("NOT_ENOUGH", { itemIds: [placement.itemId] });
      add(draft, placement.itemId, -1);
      draft.placements.push({ ...placement });
      draft.milestones.firstPlacedAt ??= at;
      return { placement: { ...placement }, moved: false };
    });
  }
  /** Back into the bag, always: a full stack must not make a piece disappear. */
  function takeBack({ requestId, placementId } = {}) {
    return transact("TAKE_BACK", requestId, { placementId }, draft => {
      const index = draft.placements.findIndex(other => other.id === placementId);
      if (index < 0) return refuse("NOT_PLACED");
      const [placement] = draft.placements.splice(index, 1);
      add(draft, placement.itemId, 1);
      return { placement };
    });
  }
  /** What the next fabric is for. No material moves, so this needs no key and leaves no receipt. */
  function chooseGoal(goal) {
    const current = read();
    if (!isGoal(goal) || goal === current.goal) return false;
    write({ ...structuredClone(current), goal });
    tell({ type: "GOAL", receipt: null });
    return true;
  }
  function reset() { write(freshLifeState(now())); tell({ type: "RESET", receipt: null }); }

  const onStorage = event => {
    if (event.storageArea && event.storageArea !== storage) return;
    if (event.key !== null && event.key !== LIFE_LOOP_STORAGE_KEY) return;
    read(); tell({ type: "OTHER_TAB", receipt: null });
  };
  windowRef?.addEventListener?.("storage", onStorage);

  return Object.freeze({
    /** Frozen. The same object until something changes, here or in another tab. */
    get state() { return known(); },
    /** False when this visit is only kept in memory. */
    get persistent() { known(); return persistent; },
    held: itemId => known().bag[itemId] ?? 0,
    nodeReadyAt: nodeId => known().readyAt[nodeId] ?? 0,
    nodeReady: nodeId => (known().readyAt[nodeId] ?? 0) <= now(),
    settleHarvest, craft, contribute, place, takeBack, chooseGoal, reset,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() { windowRef?.removeEventListener?.("storage", onStorage); listeners.clear(); }
  });
}

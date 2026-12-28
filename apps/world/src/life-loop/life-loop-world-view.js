// The practice yard as entities under the campus: plants in every state of growth, the workbench with what
// was just made on it, and the notice board with the model of the build. It only shows; it decides nothing.
import * as pc from "playcanvas";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { LIFE_NODE_KIND, LIFE_NODES, LIFE_PROJECT_BOARD, LIFE_PROP_YAW, LIFE_WORKBENCH, LIFE_YARD, LIFE_YARD_SIGN } from "./life-loop-places.js";
import { dormFinished, dormFrame, dormShell, fiberStubble, fiberTuft, harvestBit, leafPile, leafRest, LOUNGE_PANELS, loungePanel, madeItem, MODEL_FOOT, projectBoard, readyMarker, workbench, yardSign } from "./life-loop-shapes.js";
import { projectStage } from "./life-loop-catalog.js";

const MARKER_REACH = 15, BITS = 4, BIT_SECONDS = .5, MADE_SECONDS = 5;
const BENCH_TOP = Object.freeze([.05, .48, .1]);
const clamp01 = value => Math.max(0, Math.min(1, value));
/** Past its size and back again, for things that pop up. */
const spring = t => t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** What of the model is there: the share of each of its three stages. */
export function modelShares(project) {
  const stage = projectStage(project.stage), share = stage.requirements.reduce((least, { itemId, quantity }) => Math.min(least, (project.received[itemId] ?? 0) / quantity), 1);
  const of = number => project.finishedAt || project.stage > number ? 1 : project.stage === number ? clamp01(share) : 0;
  return { frame: of(1), shell: of(2), lounge: of(3), finished: Boolean(project.finishedAt) };
}

export function createLifeLoopWorldView({ app, campusRoot, groundAt = () => 0, reducedMotion = () => false }) {
  const blocks = blockMaterial("life-loop-blocks"), lights = blockMaterial("life-loop-lights", { glow: .85 });
  const root = new pc.Entity("Life_Loop_Yard", app);
  campusRoot.addChild(root);
  const add = (parent, name, parts, { at = [0, 0, 0], material = blocks, castShadows = false } = {}) => {
    const entity = blockEntity({ app, name, parts, material, castShadows });
    entity.setLocalPosition(...at);
    parent.addChild(entity);
    return entity;
  };
  const holder = (name, { x, z }, yaw) => { const entity = new pc.Entity(name, app); entity.setLocalPosition(x, groundAt(x, z), z); entity.setLocalEulerAngles(0, yaw, 0); root.addChild(entity); return entity; };

  const bench = holder("Life_Workbench", LIFE_WORKBENCH.position, LIFE_PROP_YAW);
  add(bench, "bench", workbench(), { castShadows: true });
  add(holder("Life_Yard_Sign", LIFE_YARD_SIGN.position, LIFE_PROP_YAW), "sign", yardSign(), { castShadows: true });
  const board = holder("Life_Project_Board", LIFE_PROJECT_BOARD.position, LIFE_PROP_YAW);
  add(board, "board", projectBoard(), { castShadows: true });
  const model = {
    frame: add(board, "model-frame", dormFrame(), { at: MODEL_FOOT }), shell: add(board, "model-shell", dormShell(), { at: MODEL_FOOT }),
    lounge: Array.from({ length: LOUNGE_PANELS }, (_, i) => add(board, `model-lounge-${i}`, loungePanel(i), { at: MODEL_FOOT, material: lights })),
    finished: add(board, "model-finished", dormFinished(), { at: MODEL_FOOT, material: lights })
  };

  const plants = new Map(LIFE_NODES.map((node, index) => {
    const leaf = node.kind === LIFE_NODE_KIND.LEAF, entity = holder(`Life_Node_${node.nodeId.split(".").pop()}`, node.position, index * 73 % 360);
    return [node.nodeId, { node, entity, leaf, phase: index * 1.7, growth: null, popped: 1, shaking: 0,
      full: add(entity, "full", leaf ? leafPile(index) : fiberTuft(index)), rest: add(entity, "rest", leaf ? leafRest(index) : fiberStubble(index)),
      marker: add(entity, "marker", readyMarker(), { material: lights }) }];
  }));
  const bits = [true, false].map(leaf => Array.from({ length: BITS }, (_, i) => { const entity = add(root, `bit-${i}`, harvestBit(leaf), {}); entity.enabled = false; return entity; }));
  const flights = [], from = new pc.Vec3(), to = new pc.Vec3();
  let seconds = 0, made = null;

  function setGrowth(nodeId, growth) {
    const plant = plants.get(nodeId), was = plant.growth;
    if (was === growth) return;
    plant.growth = growth;
    if (growth >= 1 && was !== null && was < 1) plant.popped = reducedMotion() ? 1 : 0;
    plant.full.enabled = growth > 0;
    plant.rest.enabled = growth < 1;
    if (growth < 1) { const size = .15 + .55 * growth; plant.full.setLocalScale(size, size, size); }
    else if (plant.popped >= 1) plant.full.setLocalScale(1, 1, 1);
  }
  function setProject(project) {
    const shares = modelShares(project);
    for (const [entity, share] of [[model.frame, shares.frame], [model.shell, shares.shell]]) { entity.enabled = share > 0; entity.setLocalScale(1, Math.max(.02, share), 1); }
    model.lounge.forEach((panel, i) => { panel.enabled = shares.lounge * LOUNGE_PANELS >= i + .999; });
    model.finished.enabled = shares.finished;
  }
  /** What came off the bench stands there for a moment before it is simply in the bag. */
  function showMade(itemId) {
    made?.entity.destroy(); made = null;
    const parts = madeItem(itemId);
    if (parts) made = { entity: add(bench, "made", parts, { at: BENCH_TOP, castShadows: true }), age: 0 };
  }
  /** Bits fly from a plant to a place in the campus frame, normally the basket. */
  function flyBits(nodeId, target) {
    const plant = plants.get(nodeId);
    if (!plant || reducedMotion()) return;
    const start = plant.entity.getLocalPosition();
    for (let i = 0; i < BITS; i++) {
      const entity = bits[plant.leaf ? 0 : 1][i], a = i * 2.4;
      flights.push({ entity, age: -i * .07, from: [start.x + Math.sin(a) * .2, start.y + (plant.leaf ? .1 : .4), start.z + Math.cos(a) * .2], to: [target.x, target.y, target.z], turn: 300 + i * 90 });
    }
  }
  /** The plant being worked on trembles a little. */
  function shake(nodeId, on) { const plant = plants.get(nodeId); if (plant) plant.shaking = on ? 1 : 0; }

  function update(dt, playerPosition) {
    const near = Math.hypot(playerPosition.x - LIFE_YARD.center.x, playerPosition.z - LIFE_YARD.center.z) <= LIFE_YARD.radius;
    if (root.enabled !== near) root.enabled = near;
    if (!near) return false;
    seconds += dt;
    const still = reducedMotion();
    for (const plant of plants.values()) {
      const ready = plant.growth >= 1, { x, z } = plant.node.position, distance = Math.hypot(playerPosition.x - x, playerPosition.z - z);
      const marked = ready && distance <= MARKER_REACH;
      if (plant.marker.enabled !== marked) plant.marker.enabled = marked;
      if (marked) {
        plant.marker.setLocalPosition(0, (plant.leaf ? .48 : .92) + (still ? 0 : Math.sin(seconds * 2.4 + plant.phase) * .035), 0);
        plant.marker.setLocalEulerAngles(0, still ? 0 : seconds * 70 % 360, 0);
      }
      if (plant.popped < 1) { plant.popped = Math.min(1, plant.popped + dt / .4); const size = .7 + .3 * spring(plant.popped); plant.full.setLocalScale(size, size, size); }
      const sway = still ? 0 : plant.shaking ? Math.sin(seconds * 30) * (plant.leaf ? 1.5 : 5) : plant.leaf ? 0 : Math.sin(seconds * 1.3 + plant.phase) * 1.6;
      plant.full.setLocalEulerAngles(sway, 0, sway * .6);
    }
    for (let i = flights.length - 1; i >= 0; i--) {
      const flight = flights[i], t = (flight.age += dt) / BIT_SECONDS;
      if (t >= 1) { flight.entity.enabled = false; flights.splice(i, 1); continue; }
      flight.entity.enabled = t > 0;
      if (t <= 0) continue;
      from.set(...flight.from); to.set(...flight.to); from.lerp(from, to, t);
      from.y += Math.sin(t * Math.PI) * .35;
      flight.entity.setLocalPosition(from);
      flight.entity.setLocalEulerAngles(t * flight.turn, t * flight.turn * .7, 0);
    }
    if (made) {
      made.age += dt;
      const t = still ? 1 : clamp01(made.age / .45), size = .2 + .8 * spring(t);
      made.entity.setLocalScale(size, size, size);
      made.entity.setLocalPosition(BENCH_TOP[0], BENCH_TOP[1] + Math.sin(t * Math.PI) * .28, BENCH_TOP[2]);
      made.entity.setLocalEulerAngles(0, still ? 0 : made.age * 40, 0);
      if (made.age > MADE_SECONDS) { made.entity.destroy(); made = null; }
    }
    return true;
  }
  return Object.freeze({
    root, setGrowth, setProject, showMade, flyBits, shake, update,
    /** Where a label belongs, in the engine's world coordinates. */
    anchor(nodeId, out = new pc.Vec3()) { const plant = plants.get(nodeId); if (!plant) return null; out.copy(plant.entity.getPosition()); out.y += plant.leaf ? .7 : .78; return out; },
    anchorOf(prop, height, out = new pc.Vec3()) { out.copy((prop === LIFE_WORKBENCH ? bench : board).getPosition()); out.y += height; return out; },
    counts: () => ({ entities: root.find(() => true).length, visible: root.enabled }),
    dispose() { root.destroy(); blocks.destroy(); lights.destroy(); }
  });
}

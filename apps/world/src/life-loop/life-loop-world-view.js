// The practice yard as entities under the campus: gathering nodes in every state of growth, the workbench with what
// was just made on it, and the notice board with the model of the build. It only shows; it decides nothing.
import * as pc from "playcanvas";
import { blockEntity, blockMaterial } from "./block-mesh.js";
import { ironShard, logPile, oreVein, remnants, woodChip } from "./harvest-shapes.js";
import { LIFE_NODE_KIND, LIFE_NODES, LIFE_PROJECT_BOARD, LIFE_PROP_YAW, LIFE_STALL, LIFE_WORKBENCH, LIFE_YARD, LIFE_YARD_SIGN } from "./life-loop-places.js";
import { buyersStall, dormFinished, dormFrame, dormShell, fiberStubble, fiberTuft, harvestBit, leafPile, leafRest, LOUNGE_PANELS, loungePanel, madeItem, MODEL_FOOT, projectBoard, readyMarker, workbench, yardSign } from "./life-loop-shapes.js";
import { projectStage } from "./life-loop-catalog.js";

const RESOURCES = {
  [LIFE_NODE_KIND.FIBER]: { full: fiberTuft, rest: fiberStubble, bit: () => harvestBit(false), markerY: .92, swing: 5 },
  [LIFE_NODE_KIND.LEAF]: { full: leafPile, rest: leafRest, bit: () => harvestBit(true), markerY: .48, swing: 1.5 },
  [LIFE_NODE_KIND.LOG]: { full: logPile, rest: () => remnants(woodChip), bit: woodChip, markerY: .76, swing: 2.5, bulky: true },
  [LIFE_NODE_KIND.ORE]: { full: oreVein, rest: () => remnants(ironShard), bit: ironShard, markerY: .89, swing: 2, bulky: true }
};
const FADE_RADIUS = .65;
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
  const faded = blockMaterial("life-loop-close");
  faded.blendType = pc.BLEND_NORMAL;
  faded.opacity = .2;
  faded.update();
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
  const stall = holder("Life_Stall", LIFE_STALL.position, LIFE_PROP_YAW);
  add(stall, "stall", buyersStall(), { castShadows: true });
  const board = holder("Life_Project_Board", LIFE_PROJECT_BOARD.position, LIFE_PROP_YAW);
  add(board, "board", projectBoard(), { castShadows: true });
  const model = {
    frame: add(board, "model-frame", dormFrame(), { at: MODEL_FOOT }), shell: add(board, "model-shell", dormShell(), { at: MODEL_FOOT }),
    lounge: Array.from({ length: LOUNGE_PANELS }, (_, i) => add(board, `model-lounge-${i}`, loungePanel(i), { at: MODEL_FOOT, material: lights })),
    finished: add(board, "model-finished", dormFinished(), { at: MODEL_FOOT, material: lights })
  };

  const nodes = new Map(LIFE_NODES.map((node, index) => {
    const shape = RESOURCES[node.kind], entity = holder(`Life_Node_${node.nodeId.split(".").pop()}`, node.position, index * 73 % 360);
    return [node.nodeId, { node, entity, shape, phase: index * 1.7, growth: null, popped: 1, shaking: false,
      full: add(entity, "full", shape.full(index)), rest: add(entity, "rest", shape.rest(index)),
      marker: add(entity, "marker", readyMarker(), { material: lights }) }];
  }));
  const bits = new Map(Object.entries(RESOURCES).map(([kind, shape]) => [kind, Array.from({ length: BITS }, (_, i) => {
    const entity = add(root, `bit-${kind}-${i}`, shape.bit());
    entity.enabled = false;
    return entity;
  })]));
  const flights = [], from = new pc.Vec3(), to = new pc.Vec3();
  let seconds = 0, made = null;

  function setGrowth(nodeId, growth) {
    const resource = nodes.get(nodeId), was = resource.growth;
    if (was === growth) return;
    resource.growth = growth;
    if (growth >= 1 && was !== null && was < 1) resource.popped = reducedMotion() ? 1 : 0;
    resource.full.enabled = growth > 0;
    resource.rest.enabled = growth < 1;
    if (growth < 1) { const size = .15 + .55 * growth; resource.full.setLocalScale(size, size, size); }
    else if (resource.popped >= 1) resource.full.setLocalScale(1, 1, 1);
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
  /** Bits fly from a resource to a place in the campus frame, normally the basket. */
  function flyBits(nodeId, target) {
    const resource = nodes.get(nodeId);
    if (!resource || reducedMotion()) return;
    const start = resource.entity.getLocalPosition();
    for (let i = 0; i < BITS; i++) {
      const entity = bits.get(resource.node.kind)[i], a = i * 2.4;
      flights.push({ entity, age: -i * .07, from: [start.x + Math.sin(a) * .2, start.y + (resource.shape.markerY - .38), start.z + Math.cos(a) * .2], to: [target.x, target.y, target.z], turn: 300 + i * 90 });
    }
  }
  /** The resource being worked on trembles a little. */
  function shake(nodeId, on) { const resource = nodes.get(nodeId); if (resource) resource.shaking = on; }

  // Piles are walkable. Fade just the one over the player's feet, keeping the
  // marker and tool solid. Smoothstep meets the opaque material at zero slope.
  let overlap = null;
  function fadePile(mesh, distance) {
    if (mesh !== overlap) {
      if (overlap) overlap.material = blocks;
      if (mesh) mesh.material = faded;
      overlap = mesh;
    }
    if (!mesh) return;
    const t = distance / FADE_RADIUS, opacity = .2 + .8 * t * t * (3 - 2 * t);
    if (faded.opacity !== opacity) { faded.opacity = opacity; faded.update(); }
  }

  function update(dt, playerPosition) {
    const near = Math.hypot(playerPosition.x - LIFE_YARD.center.x, playerPosition.z - LIFE_YARD.center.z) <= LIFE_YARD.radius;
    if (root.enabled !== near) root.enabled = near;
    if (!near) { fadePile(null); return false; }
    seconds += dt;
    const still = reducedMotion();
    let pile = null, gap = FADE_RADIUS;
    for (const resource of nodes.values()) {
      const ready = resource.growth >= 1, { x, z } = resource.node.position, distance = Math.hypot(playerPosition.x - x, playerPosition.z - z);
      if (resource.shape.bulky && resource.full.enabled && distance < gap) {
        pile = resource.full.render.meshInstances[0];
        gap = distance;
      }
      const marked = ready && distance <= MARKER_REACH;
      if (resource.marker.enabled !== marked) resource.marker.enabled = marked;
      if (marked) {
        resource.marker.setLocalPosition(0, resource.shape.markerY + (still ? 0 : Math.sin(seconds * 2.4 + resource.phase) * .035), 0);
        resource.marker.setLocalEulerAngles(0, still ? 0 : seconds * 70 % 360, 0);
      }
      if (resource.popped < 1) { resource.popped = Math.min(1, resource.popped + dt / .4); const size = .7 + .3 * spring(resource.popped); resource.full.setLocalScale(size, size, size); }
      const sway = still ? 0 : resource.shaking ? Math.sin(seconds * 30) * resource.shape.swing : resource.node.kind === LIFE_NODE_KIND.FIBER ? Math.sin(seconds * 1.3 + resource.phase) * 1.6 : 0;
      resource.full.setLocalEulerAngles(sway, 0, sway * .6);
    }
    fadePile(pile, gap);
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
    anchor(nodeId, out = new pc.Vec3()) { const resource = nodes.get(nodeId); if (!resource) return null; out.copy(resource.entity.getPosition()); out.y += Math.max(.7, resource.shape.markerY - .14); return out; },
    anchorOf(prop, height, out = new pc.Vec3()) { out.copy((prop === LIFE_WORKBENCH ? bench : prop === LIFE_STALL ? stall : board).getPosition()); out.y += height; return out; },
    counts: () => ({ entities: root.find(() => true).length, visible: root.enabled }),
    dispose() { root.destroy(); blocks.destroy(); lights.destroy(); faded.destroy(); }
  });
}

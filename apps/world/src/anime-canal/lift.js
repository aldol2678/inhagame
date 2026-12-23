import * as pc from 'playcanvas';
import { cutTriangles } from './lift-cut.js';
import { LIFT_DATA, LIFT_HOUSES } from './lift-data.js';
import { liftFieldSteps, unpackSteps } from './lift-field.js';
import { installedLift } from './lift-shader.js';
import { createLiftView } from './lift-view.js';
import { finish } from './steps.js';

const ROOM_UNDER_CAMERA = .6;      // the ground may come this near to the camera
const SETTLE = 6;                  // per second, for the camera's way out of a hill
const FOOT = .04;                  // what lies lower than this stands on the ground

export function* loadLiftSteps() { return yield* liftFieldSteps(yield* unpackSteps(Uint8Array.from(atob(LIFT_DATA), c => c.charCodeAt(0)))); }
export const loadLiftField = () => finish(loadLiftSteps());

/** The floor a drawn part of a house belongs to, or null when the part follows the ground. */
export function ownLevel(entity) {
  for (let node = entity; node; node = node.parent) {
    if (!node.name?.startsWith('bldg_')) continue;
    for (const [house, level] of Object.entries(LIFT_HOUSES)) if (node.name === house || node.name.startsWith(`${house}_`)) return level;
  }
  return null;
}

/** A cut copy of a mesh, or null when it already lies on one face. `level` is the height it keeps, for all of it or for every place, or null. */
function cutMesh(device, instance, field, level) {
  const { mesh, node } = instance, primitive = mesh.primitive[0];
  if (primitive.type !== pc.PRIMITIVE_TRIANGLES || !mesh.vertexBuffer) return null;
  const { center: c, halfExtents: h } = instance.aabb, { minX, minZ } = field.origin;
  const onOneFace = field.oneFace(c.x - h.x - minX, -c.z - h.z - minZ, c.x + h.x - minX, -c.z + h.z - minZ);
  if (onOneFace && level === null) return null;
  const streams = mesh.vertexBuffer.format.elements.map(({ name, numComponents, dataType, normalize }) => {
    const data = [];
    mesh.getVertexStream(name, data);
    return { name, size: numComponents, dataType, normalize, data };
  });
  const { data: m } = node.getWorldTransform();
  const find = list => list.find(s => s.name === pc.SEMANTIC_POSITION);
  const placesOf = ({ data, size }) => {
    const count = data.length / size, places = new Float64Array(count * 2);
    for (let k = 0; k < count; k++) {
      const x = data[k * size], y = data[k * size + 1], z = data[k * size + 2];
      places[k * 2] = m[0] * x + m[4] * y + m[8] * z + m[12];
      places[k * 2 + 1] = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
    }
    return places;
  };
  const places = placesOf(find(streams));
  let indices = [];
  if (primitive.indexed) mesh.getIndices(indices); else indices = Array.from({ length: places.length / 2 }, (_, k) => k);
  let cut = onOneFace ? null : cutTriangles({ streams, indices, places }, field);
  if (level !== null) {
    // The picture will raise every point by the ground under it; take that back out.
    // Where the ground falls away, the foot of a wall goes down with it.
    cut ??= { streams, indices };
    const position = find(cut.streams), at = placesOf(position), tall = Math.hypot(m[4], m[5], m[6]);
    let moved = false;
    for (let k = 0; k < at.length / 2; k++) {
      const [x, y, z] = position.data.slice(k * position.size, k * position.size + 3);
      const up = (typeof level === 'function' ? level(at[k * 2], at[k * 2 + 1]) : level) - field.heightAt(at[k * 2], at[k * 2 + 1]);
      if (Math.abs(up) < 1e-4 || (up > 0 && m[1] * x + m[5] * y + m[9] * z + m[13] < FOOT)) continue;
      position.data[k * position.size + 1] += up / tall; moved = true;
    }
    if (!moved && cut.streams === streams) return null;
  }
  if (!cut) return null;
  const copy = new pc.Mesh(device);
  for (const { name, size, dataType, normalize, data } of cut.streams) copy.setVertexStream(name, data, size, data.length / size, dataType, normalize);
  copy.setIndices(cut.indices);
  copy.update(pc.PRIMITIVE_TRIANGLES);
  return copy;
}

/**
 * Raises and lowers the drawn campus. Nothing the game computes with is touched:
 * positions, walls, routes and saves stay on the flat plane.
 */
export function createLift({ app, camera, field, getPlayerPosition, levelOf = ownLevel }) {
  const shader = installedLift();
  if (!shader) return null;
  field ??= loadLiftField();
  shader.setHeights(field.heights);
  const amount = { gain: 0, base: 0 }, view = createLiftView({ camera, field, amount });
  const kept = new Map();            // mesh instance → today's mesh
  const waiting = [], seen = new WeakSet();
  const copies = new Map();          // mesh instance → its cut copy, or null when it needs none
  let attached = false, extra = 0, longest = 0, spent = 0;

  /** The parts under `root` that may have to be cut, except those in `covered` or on no layer, which are not drawn. */
  function partsOf(root, covered, leaveOut) {
    const parts = [];
    root.forEach(entity => {
      if (!entity.render?.layers.length || leaveOut?.(entity)) return;
      for (const instance of entity.render.meshInstances)
        if (!seen.has(instance) && !covered?.has(instance) && !instance.skinInstance && !instance.morphInstance) parts.push(instance);
    });
    return parts;
  }
  function add(root, covered = null) {
    for (const instance of partsOf(root, covered)) { seen.add(instance); waiting.push(instance); }
  }
  const cutNow = instance => cutMesh(app.graphicsDevice, instance, field, levelOf(instance.node));
  /** Cuts the parts under `root` before they are needed, one per step. Nothing in the picture changes yet. */
  function* prepare(root, covered = null, leaveOut = null) {
    for (const instance of partsOf(root, covered, leaveOut)) {
      if (!instance.mesh || copies.has(instance)) continue;
      copies.set(instance, cutNow(instance));
      yield;
    }
  }
  /** Cuts what is waiting, for about `budget` milliseconds. Returns true when nothing is left. */
  function fit(budget = Infinity) {
    if (!waiting.length) return true;
    const started = performance.now();
    while (waiting.length && performance.now() - started < budget) {
      const instance = waiting.shift();
      if (!instance.mesh || kept.has(instance)) continue;      // streamed out meanwhile
      if (!copies.has(instance)) copies.set(instance, cutNow(instance));
      const copy = copies.get(instance);
      if (!copy) continue;
      kept.set(instance, instance.mesh);
      instance.mesh.incRefCount();   // the engine must not drop it while the copy is in use
      instance.mesh = copy;
    }
    const took = performance.now() - started;
    longest = Math.max(longest, took); spent += took;
    return !waiting.length;
  }
  /** Forgets what was streamed out; the game has destroyed those objects itself, and the copies they showed with them. */
  function prune() {
    for (const [instance, mesh] of kept) {
      if (instance.mesh) continue;
      kept.delete(instance);
      mesh.decRefCount();
      if (mesh.refCount < 1) mesh.destroy();
    }
    for (const [instance, copy] of copies) if (!instance.mesh) { copies.delete(instance); if (copy?.vertexBuffer) copy.destroy(); }
  }
  function unfit() {
    prune();
    waiting.length = 0;
    for (const [instance, mesh] of kept) {
      instance.mesh = mesh;
      mesh.decRefCount();
      seen.delete(instance);
    }
    kept.clear();
  }

  function setGain(gain) {
    amount.gain = gain;
    if (gain && !attached) { view.attach(); attached = true; }
    if (!gain && attached) { view.detach(); attached = false; }
    if (!gain) { extra = 0; amount.base = 0; }
    shader.setLift(amount.gain, amount.base);
  }

  /** Follows the player; lowers the hills a little where they would hide the camera. */
  function follow(dt) {
    if (!amount.gain) return;
    const player = getPlayerPosition(), ground = field.heightAt(player.x, player.z), eye = camera.getPosition();
    const head = player.y + 1;
    let wanted = 0;
    for (const t of [.35, .7, 1]) {
      const x = player.x + (eye.x - player.x) * t, z = player.z + (-eye.z - player.z) * t, y = head + (eye.y - head) * t;
      wanted = Math.max(wanted, amount.gain * (field.heightAt(x, z) - ground) - (y - ROOM_UNDER_CAMERA));
    }
    extra += (wanted - extra) * Math.min(1, dt * SETTLE);
    amount.base = ground + extra / amount.gain;
    shader.setLift(amount.gain, amount.base);
  }

  return Object.freeze({
    add, prepare, fit, prune, setGain, follow, field, amount,
    /** How much higher than today a place is drawn right now. */
    raise: (x, z) => amount.gain ? amount.gain * (field.heightAt(x, z) - amount.base) : 0,
    status: () => ({ gain: amount.gain, base: amount.base, cut: kept.size, waiting: waiting.length, spentMs: Math.round(spent), longestMs: Math.round(longest) }),
    /** Today's meshes again, for when the look is off. */
    rest() { setGain(0); unfit(); },
    destroy() {
      setGain(0); unfit();
      for (const copy of copies.values()) copy?.destroy();
      copies.clear();
    }
  });
}

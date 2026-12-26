import { RELIEF_SPACING } from '../campus-relief-grid.js';
import { campusReliefHeight, forEachReliefTriangle } from '../campus-relief.js';
import { cutTriangles } from './lift-cut.js';
import { LIFT_GRID } from './lift-shader.js';
import { hillGround } from './raised-ground.js';

// Some lawns have gentle humps that people walk over. What is laid on such a lawn
// is cut along the creases of the hump and follows it, so nothing sinks into the
// grass and nobody wades through the paving.
//
// The terraces before 정석 and behind 본관 are floors of their own above the hills.
// Their sheets give their height above the lawns of the canal; the hills under them
// are taken off again, and since the picture adds the same hills the floor comes
// out flat.
//
// The bank of 인경호 is steeper than the hills can draw, which know one height for
// every campus unit. Its sheets take the place of the ground: they are shaped by a
// function of their own, asked wherever they cross a fold of the hills.

/** Added to the height of a sheet that counts from the lawns of the canal. */
export const ABOVE_LAWNS = 64;
/** Cut into the single faces of the hills. */
const EVERY = { sizeAt: () => 1, oneFace: () => false };

const cell = v => Math.floor(v / RELIEF_SPACING), humps = new Set();
forEachReliefTriangle((way, a, b, c) => humps.add(`${cell((a[0] + b[0] + c[0]) / 3)},${cell((a[2] + b[2] + c[2]) / 3)}`));
const HUMPS = {
  sizeAt: () => 1,
  oneFace(u0, v0, u1, v1) {
    for (let i = cell(u0 + LIFT_GRID.minX); i <= cell(u1 + LIFT_GRID.minX); i++) for (let j = cell(v0 + LIFT_GRID.minZ); j <= cell(v1 + LIFT_GRID.minZ); j++) if (humps.has(`${i},${j}`)) return false;
    return true;
  }
};

const PART = 1500;                     // triangles done at a time
/**
 * Takes loose triangles (x, y, z of three corners, one tag each); returns them lying on the lawn, with their outward sides.
 * With `shape` they take the height it gives, `heightAt` above the lawns of the canal over ground drawn at `groundAt`, cut along its folds if `fold`. In steps.
 */
export function* drapeSteps(corners, tags, shape = null) {
  const parts = [], floor = [[], []], own = [[], []];
  for (let t = 0; t < tags.length; t++) { const high = corners[t * 9 + 1] > ABOVE_LAWNS / 2 ? 1 : 0; for (let k = 0; k < 9; k++) floor[high].push(corners[t * 9 + k]); own[high].push(tags[t]); }
  for (const high of [0, 1]) for (let t = 0; t < own[high].length; t += PART) { parts.push(drapePart(floor[high].slice(t * 9, (t + PART) * 9), own[high].slice(t, t + PART), high === 1, shape)); yield; }
  const joined = (kind, name) => { const out = new kind(parts.reduce((sum, part) => sum + part[name].length, 0)); let at = 0; for (const part of parts) { out.set(part[name], at); at += part[name].length; } return out; };
  return { corners: joined(Float32Array, 'corners'), tags: joined(Uint16Array, 'tags'), normals: joined(Float32Array, 'normals') };
}

function drapePart(corners, tags, raised, shape) {
  const count = tags.length * 3, places = new Float64Array(count * 2), tag = new Float32Array(count);
  for (let k = 0; k < count; k++) { places[k * 2] = corners[k * 3]; places[k * 2 + 1] = corners[k * 3 + 2]; tag[k] = tags[Math.floor(k / 3)]; }
  const whole = { streams: [{ data: Float32Array.from(corners), size: 3 }, { data: tag, size: 1 }], indices: Uint32Array.from({ length: count }, (_, k) => k), places };
  const { streams: [{ data: at }, { data: look }], indices } = shape && !shape.fold ? whole : cutTriangles(whole, raised || shape ? EVERY : HUMPS) ?? whole;
  const laid = new Float32Array(indices.length * 3), rows = new Uint16Array(indices.length / 3), normals = new Float32Array(indices.length);
  indices.forEach((from, k) => {
    const x = at[from * 3], z = at[from * 3 + 2];
    laid[k * 3] = x; laid[k * 3 + 1] = shape ? shape.heightAt(x, z) : at[from * 3 + 1] + (raised ? 0 : campusReliefHeight(x, z)); laid[k * 3 + 2] = z;
  });
  for (let t = 0; t < rows.length; t++) {
    rows[t] = look[indices[t * 3]];
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = laid.subarray(t * 9, t * 9 + 9), u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n) * Math.sign(n[1]);
    if (long) n.forEach((value, k) => { normals[t * 3 + k] = value / long; }); else normals[t * 3 + 1] = 1;
  }
  if (raised || shape) for (let k = 0; k < laid.length; k += 3) laid[k + 1] -= shape ? shape.groundAt(laid[k], laid[k + 2]) : ABOVE_LAWNS + hillGround(laid[k], laid[k + 2]);
  return { corners: laid, tags: rows, normals };
}

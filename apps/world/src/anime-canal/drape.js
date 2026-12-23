import { RELIEF_SPACING } from '../campus-relief-grid.js';
import { campusReliefHeight, forEachReliefTriangle } from '../campus-relief.js';
import { cutTriangles } from './lift-cut.js';
import { LIFT_GRID } from './lift-shader.js';

// Some lawns have gentle humps that people walk over. What is laid on such a lawn
// is cut along the creases of the hump and follows it, so nothing sinks into the
// grass and nobody wades through the paving.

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
/** Takes loose triangles (x, y, z of three corners, one tag each); returns them lying on the lawn, with their outward sides. In steps. */
export function* drapeSteps(corners, tags) {
  const parts = [];
  for (let t = 0; t < tags.length; t += PART) { parts.push(drapePart(corners.slice(t * 9, (t + PART) * 9), tags.slice(t, t + PART))); yield; }
  const joined = (kind, name) => { const out = new kind(parts.reduce((sum, part) => sum + part[name].length, 0)); let at = 0; for (const part of parts) { out.set(part[name], at); at += part[name].length; } return out; };
  return { corners: joined(Float32Array, 'corners'), tags: joined(Uint16Array, 'tags'), normals: joined(Float32Array, 'normals') };
}

function drapePart(corners, tags) {
  const count = tags.length * 3, places = new Float64Array(count * 2), tag = new Float32Array(count);
  for (let k = 0; k < count; k++) { places[k * 2] = corners[k * 3]; places[k * 2 + 1] = corners[k * 3 + 2]; tag[k] = tags[Math.floor(k / 3)]; }
  const whole = { streams: [{ data: Float32Array.from(corners), size: 3 }, { data: tag, size: 1 }], indices: Uint32Array.from({ length: count }, (_, k) => k), places };
  const { streams: [{ data: at }, { data: look }], indices } = cutTriangles(whole, HUMPS) ?? whole;
  const laid = new Float32Array(indices.length * 3), rows = new Uint16Array(indices.length / 3), normals = new Float32Array(indices.length);
  indices.forEach((from, k) => {
    const x = at[from * 3], z = at[from * 3 + 2];
    laid[k * 3] = x; laid[k * 3 + 1] = at[from * 3 + 1] + campusReliefHeight(x, z); laid[k * 3 + 2] = z;
  });
  for (let t = 0; t < rows.length; t++) {
    rows[t] = look[indices[t * 3]];
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = laid.subarray(t * 9, t * 9 + 9), u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n) * Math.sign(n[1]);
    if (long) n.forEach((value, k) => { normals[t * 3 + k] = value / long; }); else normals[t * 3 + 1] = 1;
  }
  return { corners: laid, tags: rows, normals };
}

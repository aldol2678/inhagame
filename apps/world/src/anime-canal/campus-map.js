import { SITE_FEATURES } from '../basic-campus.js';
import { CAMPUS_NIGHT_LAMPS } from '../environment/night-campus-lamp-layout.js';
import { GRASS_CARE, KIND } from './ground-kinds.js';
import { finish } from './steps.js';

// Small top-down pictures of the campus, painted from the ground that is drawn.
// The shaders read them, so road edges, tree feet, lamp light and the light on
// slopes need no extra geometry.

/** The rectangle all campus pictures cover: one height point per campus unit. */
export const CAMPUS_FRAME = Object.freeze({ minX: -192, minZ: -192, width: 512, depth: 448 });
export const CAMPUS_MAP = Object.freeze({ columns: 1024, rows: 896, step: .5 });
export const POOL_ID = 'site_218220690';
export const PATH_RANGE = 2;      // red: campus units from the asphalt edge, +-2
// Blue is one of these codes: 0 no grass, NEAR paving with grass right beside it,
// from FIRST on grass: how it is kept (row of GRASS_CARE) and its height from -1 to +1.
// Beds that lie higher than that get no tufts, which would stick out of their walls.
export const GRASS_CODE = Object.freeze({ near: 4, first: 8, heights: 61, step: 30 });
export const SLOPE_RANGE = .75;   // relief: how far the ground climbs per unit, +-.75

const clamp01 = value => Math.min(1, Math.max(0, value));
const grassCode = (care, y) => GRASS_CODE.first + Math.max(0, GRASS_CARE.indexOf(care)) * GRASS_CODE.heights
  + Math.min(GRASS_CODE.heights - 1, Math.max(0, Math.round((y + 1) * GRASS_CODE.step)));

export function canalPool() {
  return SITE_FEATURES.find(feature => feature.id === POOL_ID).vertices;
}

/** Is the point inside this ring, convex or concave? */
export function insideRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export const campusLamps = () => CAMPUS_NIGHT_LAMPS.filter(({ head }) => head);

const LAID_ON = new Set([KIND.brick, KIND.paving, KIND.plaza]);

/** Calls `visit(index, x, z, y)` for every map point under a triangle seen from above. */
function eachUnder([ax, ay, az, bx, by, bz, cx, cy, cz], visit) {
  const { columns, rows, step } = CAMPUS_MAP, { minX, minZ } = CAMPUS_FRAME, area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - minZ) / step - .5)), j1 = Math.min(rows - 1, Math.floor((Math.max(az, bz, cz) - minZ) / step - .5));
  const dydx = ((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / area, dydz = ((cy - ay) * (bx - ax) - (by - ay) * (cx - ax)) / area;
  for (let j = j0; j <= j1; j++) {
    const z = minZ + (j + .5) * step;
    let from = Infinity, to = -Infinity;
    for (const [px, pz, qx, qz] of [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]]) {
      if ((pz > z) === (qz > z)) continue;
      const x = px + (qx - px) * (z - pz) / (qz - pz);
      from = Math.min(from, x); to = Math.max(to, x);
    }
    const i1 = Math.min(columns - 1, Math.floor((to - minX) / step - .5));
    for (let i = Math.max(0, Math.ceil((from - minX) / step - .5)); i <= i1; i++) {
      const x = minX + (i + .5) * step;
      visit(j * columns + i, x, z, ay + dydx * (x - ax) + dydz * (z - az));
    }
  }
}

/**
 * The outer edge of everything that is asphalt, as short pieces. Roads overlap
 * where they meet, so an edge counts only where no other asphalt lies beyond it.
 */
export function* edgeSteps(faces, isAsphalt) {
  const CELL = 4, cells = new Map(), list = [], shared = new Map();
  const key = (x, z) => `${Math.round(x * 50)},${Math.round(z * 50)}`;
  for (let t = 0; t < faces.count; t++) {
    if (t % 4096 === 4095) yield;
    if (!isAsphalt(t) || faces.normals[t * 3 + 1] < .8) continue;
    const c = faces.corners.subarray(t * 9, t * 9 + 9), ring = [[c[0], c[2]], [c[3], c[5]], [c[6], c[8]]];
    if ((ring[1][0] - ring[0][0]) * (ring[2][1] - ring[0][1]) - (ring[1][1] - ring[0][1]) * (ring[2][0] - ring[0][0]) < 0) ring.reverse();
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
      const at = `${i},${j}`;
      if (!cells.has(at)) cells.set(at, []);
      cells.get(at).push(ring);
    }
    list.push(ring);
    ring.forEach((p, k) => { const q = ring[(k + 1) % 3]; shared.set(`${key(...p)}|${key(...q)}`, true); });
  }
  const covered = (x, z) => (cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some(ring => ring.every(([px, pz], k) => {
    const [qx, qz] = ring[(k + 1) % 3];
    return (qx - px) * (z - pz) - (qz - pz) * (x - px) >= 0;
  }));
  const edges = [];
  for (const [n, ring] of list.entries()) for (let k = 0; k < 3; k++) {
    if (k === 0 && n % 512 === 511) yield;
    const [px, pz] = ring[k], [qx, qz] = ring[(k + 1) % 3], long = Math.hypot(qx - px, qz - pz);
    if (long < 1e-4 || shared.has(`${key(qx, qz)}|${key(px, pz)}`)) continue;
    const parts = Math.max(1, Math.ceil(long / 1.5)), nx = (qz - pz) / long, nz = -(qx - px) / long;    // to the outside
    for (let n = 0; n < parts; n++) {
      const a = n / parts, b = (n + 1) / parts, m = (a + b) / 2;
      if (covered(px + (qx - px) * m + nx * .04, pz + (qz - pz) * m + nz * .04)) continue;
      edges.push([px + (qx - px) * a, pz + (qz - pz) * a, px + (qx - px) * b, pz + (qz - pz) * b]);
    }
  }
  return edges;
}
export const asphaltEdges = (faces, isAsphalt) => finish(edgeSteps(faces, isAsphalt));

/** What lies on top at every map point: its kind, height and row of `paints`, and whether asphalt lies there or below. */
export function* surfaceSteps({ faces, paints }) {
  const count = CAMPUS_MAP.columns * CAMPUS_MAP.rows;
  const top = new Float32Array(count).fill(-Infinity), kind = new Uint8Array(count).fill(255), look = new Uint16Array(count), road = new Uint8Array(count);
  let work = 0;
  for (let t = 0; t < faces.count; t++) {
    if (faces.normals[t * 3 + 1] < .8) continue;
    const own = paints[faces.tags[t]].kind;
    eachUnder(faces.corners.subarray(t * 9, t * 9 + 9), (k, x, z, y) => {
      work++;
      if (own === KIND.asphalt) road[k] = 1;
      if (y >= top[k]) { top[k] = y; kind[k] = own; look[k] = faces.tags[t]; }
    });
    if (work > 40000) { work = 0; yield; }
  }
  return { top, kind, look, road };
}

/**
 * RGBA bytes: R distance from the asphalt edge, G shade at the foot of trees and
 * walls, B height of the grass, A light pools of the street lamps. In steps.
 */
export function* campusMapSteps(data, { faces, paints, plants = [], walls = [], lamps = campusLamps() }) {
  const { columns, rows, step } = CAMPUS_MAP, { minX, minZ } = CAMPUS_FRAME, count = columns * rows;
  const { top, kind, look, road } = yield* surfaceSteps({ faces, paints });
  const near = new Float32Array(count).fill(PATH_RANGE), foot = new Float32Array(count), glow = new Float32Array(count);
  const around = (x0, z0, x1, z1, visit) => {
    const i0 = Math.max(0, Math.floor((x0 - minX) / step)), i1 = Math.min(columns - 1, Math.ceil((x1 - minX) / step));
    const j0 = Math.max(0, Math.floor((z0 - minZ) / step)), j1 = Math.min(rows - 1, Math.ceil((z1 - minZ) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) visit(j * columns + i, minX + (i + .5) * step, minZ + (j + .5) * step);
  };
  const along = (x, z, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  };
  // A plaza laid over a road hides the road and its kerb; painted lines do not.
  const isRoad = k => road[k] === 1 && (kind[k] === KIND.asphalt || kind[k] === KIND.marking);
  const pointAt = (x, z) => Math.min(rows - 1, Math.max(0, Math.floor((z - minZ) / step))) * columns + Math.min(columns - 1, Math.max(0, Math.floor((x - minX) / step)));
  const edges = (yield* edgeSteps(faces, t => paints[faces.tags[t]].kind === KIND.asphalt)).filter(([ax, az, bx, bz]) => {
    const long = Math.hypot(bx - ax, bz - az), inX = -(bz - az) / long, inZ = (bx - ax) / long, x = (ax + bx) / 2, z = (az + bz) / 2;
    return isRoad(pointAt(x + inX * .3, z + inZ * .3)) || isRoad(pointAt(x + inX * .7, z + inZ * .7));
  });
  // Bricks and slabs laid on asphalt have an edge of their own, with the road outside.
  edges.push(...(yield* edgeSteps(faces, t => t >= faces.laid && LAID_ON.has(paints[faces.tags[t]].kind))).filter(([ax, az, bx, bz]) => {
    const long = Math.hypot(bx - ax, bz - az), outX = (bz - az) / long, outZ = -(bx - ax) / long, x = (ax + bx) / 2, z = (az + bz) / 2;
    return isRoad(pointAt(x + outX * .5, z + outZ * .5)) && !isRoad(pointAt(x - outX * .5, z - outZ * .5));
  }));
  yield;
  for (const [n, [ax, az, bx, bz]] of edges.entries()) {
    around(Math.min(ax, bx) - PATH_RANGE, Math.min(az, bz) - PATH_RANGE, Math.max(ax, bx) + PATH_RANGE, Math.max(az, bz) + PATH_RANGE,
      (k, x, z) => { near[k] = Math.min(near[k], along(x, z, ax, az, bx, bz)); });
    if (n % 256 === 255) yield;
  }
  for (const [n, { x: cx, z: cz, radius }] of plants.entries()) {
    const wide = Math.min(6, Math.max(.8, radius * 1.05));
    around(cx - wide, cz - wide, cx + wide, cz + wide, (k, x, z) => {
      const d = Math.hypot(x - cx, z - cz);
      foot[k] = Math.max(foot[k], .55 * clamp01(1 - d / wide) + .45 * clamp01(1 - d / .7));
    });
    if (n % 128 === 127) yield;
  }
  const WALL = 1.5;
  for (const [n, { ring }] of walls.entries()) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j], b = ring[i];
      around(Math.min(a.x, b.x) - WALL, Math.min(a.z, b.z) - WALL, Math.max(a.x, b.x) + WALL, Math.max(a.z, b.z) + WALL,
        (k, x, z) => { foot[k] = Math.max(foot[k], .72 * clamp01(1 - along(x, z, a.x, a.z, b.x, b.z) / WALL) ** 1.5); });
    }
    if (n % 64 === 63) yield;
  }
  yield;
  for (const { head } of lamps) around(head.x - 11, head.z - 11, head.x + 11, head.z + 11, (k, x, z) => {
    const d = Math.hypot(x - head.x, z - head.z) / 11;
    glow[k] = Math.min(1, glow[k] + (d < 1 ? (1 - d * d) ** 2 * .78 : 0));
  });
  yield;
  const grass = k => kind[k] === KIND.grass;
  for (let k = 0; k < count; k++) {
    const i = k % columns, j = (k - i) / columns;
    if (i === 0 && j % 64 === 63) yield;
    const beside = !grass(k) && [-1, 0, 1].some(b => j + b >= 0 && j + b < rows && [-1, 0, 1].some(a => i + a >= 0 && i + a < columns && grass(k + b * columns + a)));
    data[k * 4] = Math.round(clamp01((isRoad(k) ? -near[k] : near[k]) / PATH_RANGE * .5 + .5) * 255);
    data[k * 4 + 1] = Math.round(foot[k] * 255);
    data[k * 4 + 2] = grass(k) && Math.abs(top[k]) <= 1 ? grassCode(paints[look[k]].paint, top[k]) : grass(k) || beside ? GRASS_CODE.near : 0;
    data[k * 4 + 3] = Math.round(glow[k] * 255);
  }
}

/** The campus map in one go. */
export function paintCampusMap(scene) {
  const data = new Uint8Array(CAMPUS_MAP.columns * CAMPUS_MAP.rows * 4);
  finish(campusMapSteps(data, scene));
  return data;
}

/**
 * RGBA bytes, one point per campus unit: R and G how the ground climbs along x
 * and z, B crests (bright) and hollows (dark), A how steep it is around here.
 */
export function* reliefSteps({ heights, columns }) {
  const { width, depth } = CAMPUS_FRAME, data = new Uint8Array(width * depth * 4);
  const at = (i, j) => heights[Math.min(depth, Math.max(0, j)) * columns + Math.min(width, Math.max(0, i))];
  const steep = new Float32Array(width * depth);
  for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
    if (i === 0 && j % 64 === 63) yield;
    // Over two units instead of one, so the facets of the ground melt into each other.
    const gx = (at(i + 2, j) + at(i + 2, j + 1) - at(i - 1, j) - at(i - 1, j + 1)) / 6, gz = (at(i, j + 2) + at(i + 1, j + 2) - at(i, j - 1) - at(i + 1, j - 1)) / 6;
    const middle = (at(i, j) + at(i + 1, j) + at(i, j + 1) + at(i + 1, j + 1)) / 4;
    const ring = (at(i - 2, j) + at(i + 3, j) + at(i, j - 2) + at(i, j + 3) + at(i - 2, j + 1) + at(i + 3, j + 1) + at(i + 1, j - 2) + at(i + 1, j + 3)) / 8, k = j * width + i;
    steep[k] = Math.hypot(gx, gz);
    data[k * 4] = Math.round(clamp01(gx / SLOPE_RANGE * .5 + .5) * 254);
    data[k * 4 + 1] = Math.round(clamp01(gz / SLOPE_RANGE * .5 + .5) * 254);
    data[k * 4 + 2] = Math.round(clamp01((middle - ring) * 1.6 + .5) * 254);
  }
  for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
    if (i === 0 && j % 64 === 0) yield;
    let sum = 0;
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) sum += steep[Math.min(depth - 1, Math.max(0, j + b)) * width + Math.min(width - 1, Math.max(0, i + a))];
    data[(j * width + i) * 4 + 3] = Math.round(clamp01(sum / 5 / .5) * 255);
  }
  return data;
}
export const paintRelief = field => finish(reliefSteps(field));

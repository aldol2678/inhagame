import { SITE_FEATURES } from '../basic-campus.js';
import { GRASS_CARE, KIND } from './ground-kinds.js';
import { campusLamps } from './lamp-places.js';
import { finish } from './steps.js';

// Small top-down pictures of the campus, painted from the ground that is drawn.
// The shaders read them, so road edges, tree feet, lamp light and the light on
// slopes need no extra geometry.

/** The rectangle all campus pictures cover: one height point per campus unit. */
export const CAMPUS_FRAME = Object.freeze({ minX: -192, minZ: -192, width: 512, depth: 448 });
export const CAMPUS_MAP = Object.freeze({ columns: 1024, rows: 896, step: .5 });
export const POOL_ID = 'site_218220690';
export const PATH_RANGE = 2;      // red: campus units from the asphalt edge, +-2
// Blue is 0 where no grass is, from FIRST on grass: how it is kept (row of GRASS_CARE) and its height from -1 to +1.
// Beds that lie higher than that get no tufts, which would stick out of their walls.
export const GRASS_CODE = Object.freeze({ first: 8, heights: 61, step: 30 });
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

export { campusLamps };

const LAID_ON = new Set([KIND.brick, KIND.paving, KIND.plaza, KIND.setts]);

/** Calls `visit(index, y)` for every map point under a triangle seen from above; its corners begin in `list` at `at`. */
function eachUnder(list, at, visit) {
  const ax = list[at], ay = list[at + 1], az = list[at + 2], bx = list[at + 3], by = list[at + 4], bz = list[at + 5], cx = list[at + 6], cy = list[at + 7], cz = list[at + 8];
  const { columns, rows, step } = CAMPUS_MAP, { minX, minZ } = CAMPUS_FRAME, area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - minZ) / step - .5)), j1 = Math.min(rows - 1, Math.floor((Math.max(az, bz, cz) - minZ) / step - .5));
  const dydx = ((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / area, dydz = ((cy - ay) * (bx - ax) - (by - ay) * (cx - ax)) / area;
  for (let j = j0; j <= j1; j++) {
    const z = minZ + (j + .5) * step, a = az > z, b = bz > z, c = cz > z;
    let from = Infinity, to = -Infinity;
    if (a !== b) from = to = ax + (bx - ax) * (z - az) / (bz - az);
    if (b !== c) { const x = bx + (cx - bx) * (z - bz) / (cz - bz); from = Math.min(from, x); to = Math.max(to, x); }
    if (c !== a) { const x = cx + (ax - cx) * (z - cz) / (az - cz); from = Math.min(from, x); to = Math.max(to, x); }
    const i1 = Math.min(columns - 1, Math.floor((to - minX) / step - .5));
    for (let i = Math.max(0, Math.ceil((from - minX) / step - .5)); i <= i1; i++) visit(j * columns + i, ay + dydx * (minX + (i + .5) * step - ax) + dydz * (z - az));
  }
}

/**
 * The outer edge of everything that is asphalt, as short pieces. Roads overlap
 * where they meet, so an edge counts only where no other asphalt lies beyond it.
 * Where a road of the look ends, one of the game may go on under grass or soil of
 * the look: with `shown`, which tells whether a place is seen as asphalt, that one
 * does not count either.
 */
export function* edgeSteps(faces, isAsphalt, shown = null) {
  const CELL = 4, FAR = 1 << 20, cells = new Map(), list = [], of = [], shared = new Set(), points = new Map();      // `list`: x and z of three corners, anticlockwise from above; `of`: which triangle that is
  let own = Infinity;                                   // where the triangles of the look begin in it
  const cellOf = (x, z) => Math.floor(x / CELL) * FAR + Math.floor(z / CELL), side = (from, to) => from * 0x4000000 + to;
  const pointOf = (x, z) => { const key = Math.round(x * 50) * FAR * 4 + Math.round(z * 50); let n = points.get(key); if (n === undefined) points.set(key, n = points.size); return n; };
  for (let t = 0; t < faces.count; t++) {
    if (t % 4096 === 4095) yield;
    if (!isAsphalt(t) || faces.normals[t * 3 + 1] < .8) continue;
    if (t >= faces.laid && own === Infinity) own = list.length;
    const c = faces.corners, at = t * 9, bx = c[at + 3], bz = c[at + 5], from = list.length;
    let ax = c[at], az = c[at + 2], cx = c[at + 6], cz = c[at + 8];
    if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0) [ax, az, cx, cz] = [cx, cz, ax, az];
    list.push(ax, az, bx, bz, cx, cz); of.push(t);
    const i1 = Math.floor(Math.max(ax, bx, cx) / CELL), j0 = Math.floor(Math.min(az, bz, cz) / CELL), j1 = Math.floor(Math.max(az, bz, cz) / CELL);
    for (let i = Math.floor(Math.min(ax, bx, cx) / CELL); i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const cell = cells.get(i * FAR + j);
      if (cell) cell.push(from); else cells.set(i * FAR + j, [from]);
    }
    const a = pointOf(ax, az), b = pointOf(bx, bz), d = pointOf(cx, cz);
    shared.add(side(a, b)); shared.add(side(b, d)); shared.add(side(d, a));
  }
  const inside = (px, pz, qx, qz, x, z) => (qx - px) * (z - pz) - (qz - pz) * (x - px) >= 0;
  const holds = (n, x, z) => inside(list[n], list[n + 1], list[n + 2], list[n + 3], x, z) && inside(list[n + 2], list[n + 3], list[n + 4], list[n + 5], x, z) && inside(list[n + 4], list[n + 5], list[n], list[n + 1], x, z);
  /** 0 where no asphalt lies, 1 where only one of the game does, 2 on a road of the look. */
  const covered = (x, z) => {
    let by = 0;
    for (const n of cells.get(cellOf(x, z)) ?? []) if (holds(n, x, z)) { if (n >= own) return 2; by = 1; }
    return by;
  };
  /** How high the uppermost of these faces lies at a place. */
  const topAt = (x, z) => {
    let top = -Infinity;
    for (const n of cells.get(cellOf(x, z)) ?? []) if (holds(n, x, z)) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = faces.corners.subarray(of[n / 6] * 9, of[n / 6] * 9 + 9), area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      top = Math.max(top, ay + ((by - ay) * ((x - ax) * (cz - az) - (z - az) * (cx - ax)) + (cy - ay) * ((bx - ax) * (z - az) - (bz - az) * (x - ax))) / area);
    }
    return top;
  };
  const edges = [];
  for (let from = 0; from < list.length; from += 6) for (let k = 0; k < 6; k += 2) {
    if (k === 0 && from % 3072 === 3066) yield;
    const px = list[from + k], pz = list[from + k + 1], qx = list[from + (k + 2) % 6], qz = list[from + (k + 2) % 6 + 1], long = Math.hypot(qx - px, qz - pz);
    if (long < 1e-4 || shared.has(side(pointOf(qx, qz), pointOf(px, pz)))) continue;
    const parts = Math.max(1, Math.ceil(long / 1.5)), nx = (qz - pz) / long, nz = -(qx - px) / long;    // to the outside
    for (let n = 0; n < parts; n++) {
      const a = n / parts, b = (n + 1) / parts, m = (a + b) / 2, mx = px + (qx - px) * m, mz = pz + (qz - pz) * m, beyond = covered(mx + nx * .04, mz + nz * .04);
      if (beyond === 2 || beyond === 1 && !(shown && from >= own && !shown(mx + nx * .5, mz + nz * .5) && !shown(mx + nx * .9, mz + nz * .9))) continue;
      edges.push([px + (qx - px) * a, pz + (qz - pz) * a, px + (qx - px) * b, pz + (qz - pz) * b]);
    }
  }
  return Object.assign(edges, { topAt });
}
export const asphaltEdges = (faces, isAsphalt) => finish(edgeSteps(faces, isAsphalt));

/** What lies on top at every map point: its kind, height and row of `paints`, and whether that is asphalt, painted lines left out. */
export function* surfaceSteps({ faces, paints }) {
  const count = CAMPUS_MAP.columns * CAMPUS_MAP.rows;
  const top = new Float32Array(count).fill(-Infinity), kind = new Uint8Array(count).fill(255), look = new Uint16Array(count), bed = new Float32Array(count).fill(-Infinity), road = new Uint8Array(count);
  let work = 0;
  for (let t = 0; t < faces.count; t++) {
    const tag = faces.tags[t], { kind: own, shaped } = paints[tag];
    if (faces.normals[t * 3 + 1] < (shaped ? .2 : .8)) continue;
    eachUnder(faces.corners, t * 9, (k, y) => {
      work++;
      if (own !== KIND.marking && y >= bed[k]) { bed[k] = y; road[k] = own === KIND.asphalt ? 1 : 0; }
      if (y >= top[k]) { top[k] = y; kind[k] = own; look[k] = tag; }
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
  const far = (x, z) => Math.sqrt(x * x + z * z);
  const along = (x, z, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    return far(x - ax - dx * t, z - az - dz * t);
  };
  // A plaza laid over a road hides the road and its kerb, with lines of its own as well; lines painted on the road do not.
  const isRoad = k => road[k] === 1;
  const pointAt = (x, z) => Math.min(rows - 1, Math.max(0, Math.floor((z - minZ) / step))) * columns + Math.min(columns - 1, Math.max(0, Math.floor((x - minX) / step)));
  const slabs = yield* edgeSteps(faces, t => t >= faces.laid && LAID_ON.has(paints[faces.tags[t]].kind));
  const roads = yield* edgeSteps(faces, t => paints[faces.tags[t]].kind === KIND.asphalt, (x, z) => isRoad(pointAt(x, z)));
  const edges = roads.filter(([ax, az, bx, bz]) => {
    const long = Math.hypot(bx - ax, bz - az), inX = -(bz - az) / long, inZ = (bx - ax) / long, x = (ax + bx) / 2, z = (az + bz) / 2, spot = [x + inX * .06, z + inZ * .06];
    return (isRoad(pointAt(x + inX * .3, z + inZ * .3)) || isRoad(pointAt(x + inX * .7, z + inZ * .7))) && slabs.topAt(...spot) <= roads.topAt(...spot);
  });
  // Bricks and slabs laid on asphalt have an edge of their own, with the road outside.
  edges.push(...slabs.filter(([ax, az, bx, bz]) => {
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
      const d = far(x - cx, z - cz);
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
    const d = far(x - head.x, z - head.z) / 11;
    glow[k] = Math.min(1, glow[k] + (d < 1 ? (1 - d * d) ** 2 * .78 : 0));
  });
  yield;
  for (let k = 0; k < count; k++) {
    if (k % 65536 === 65535) yield;
    data[k * 4] = Math.round(clamp01((isRoad(k) ? -near[k] : near[k]) / PATH_RANGE * .5 + .5) * 255);
    data[k * 4 + 1] = Math.round(foot[k] * 255);
    data[k * 4 + 2] = kind[k] === KIND.grass && Math.abs(top[k]) <= 1 ? grassCode(paints[look[k]].paint, top[k]) : 0;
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
  const { width, depth } = CAMPUS_FRAME, data = new Uint8Array(width * depth * 4), steep = new Float32Array(width * depth);
  // The heights with three more points on every side, which repeat the edge.
  const wide = width + 7, high = new Float32Array(wide * (depth + 7));
  for (let j = 0; j < depth + 7; j++) for (let i = 0; i < wide; i++) high[j * wide + i] = heights[Math.min(depth, Math.max(0, j - 3)) * columns + Math.min(width, Math.max(0, i - 3))];
  const row = j => {
    for (let i = 0, k = j * width, o = (j + 3) * wide + 3; i < width; i++, k++, o++) {
      const p = o + wide, below = o - wide, above = p + wide;
      // Over two units instead of one, so the facets of the ground melt into each other.
      const gx = (high[o + 2] + high[p + 2] - high[o - 1] - high[p - 1]) / 6, gz = (high[above] + high[above + 1] - high[below] - high[below + 1]) / 6;
      const middle = (high[o] + high[o + 1] + high[p] + high[p + 1]) / 4;
      const ring = (high[o - 2] + high[o + 3] + high[below - wide] + high[above + wide] + high[p - 2] + high[p + 3] + high[below - wide + 1] + high[above + wide + 1]) / 8;
      steep[k] = Math.sqrt(gx * gx + gz * gz);
      data[k * 4] = Math.round(clamp01(gx / SLOPE_RANGE * .5 + .5) * 254);
      data[k * 4 + 1] = Math.round(clamp01(gz / SLOPE_RANGE * .5 + .5) * 254);
      data[k * 4 + 2] = Math.round(clamp01((middle - ring) * 1.6 + .5) * 254);
    }
  };
  for (let j = 0; j < depth; j++) { if (j % 64 === 63) yield; row(j); }
  for (let j = 0; j < depth; j++) {
    if (j % 64 === 0) yield;
    const down = Math.max(0, j - 1) * width, up = Math.min(depth - 1, j + 1) * width;
    for (let i = 0, k = j * width; i < width; i++, k++)
      data[k * 4 + 3] = Math.round(clamp01((steep[k] + steep[i < width - 1 ? k + 1 : k] + steep[i ? k - 1 : k] + steep[up + i] + steep[down + i]) / 5 / .5) * 255);
  }
  return data;
}
export const paintRelief = field => finish(reliefSteps(field));

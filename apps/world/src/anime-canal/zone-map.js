import { SITE_FEATURES } from '../basic-campus.js';
import { campusReliefHeight } from '../campus-relief.js';
import { CAMPUS_PATH_WIDTHS, CAMPUS_ROADS } from '../campus-road-layout.js';
import { CAMPUS_NIGHT_LAMPS } from '../environment/night-campus-lamp-layout.js';
import { MAIN_HALL_WALKWAYS } from '../main-hall-walkway-layout.js';
import { ANIME_CANAL_ZONE } from './policy.js';

// A small top-down picture of the pilot area, painted from the same layout data
// the campus is built from. The ground shader reads it, so path edges, tree
// feet and lamp light need no extra geometry.

export const POOL_ID = 'site_218220690';
export const PATH_RANGE = 2;      // red: metres-in-game from the asphalt edge, +-2
export const HEIGHT_RANGE = .6;   // blue: ground height where grass may grow, 0 = no grass

const clamp01 = value => Math.min(1, Math.max(0, value));

export function canalPool() {
  return SITE_FEATURES.find(feature => feature.id === POOL_ID).vertices;
}

function pathSegments() {
  const out = [];
  const add = (points, width) => {
    for (let i = 1; i < points.length; i++) out.push({ a: points[i - 1], b: points[i], half: width / 2 });
  };
  for (const feature of SITE_FEATURES) if (feature.kind === 'path') add(feature.vertices, CAMPUS_PATH_WIDTHS[feature.id] || 3.5);
  for (const road of CAMPUS_ROADS) add(road.vertices, road.width);
  for (const walk of MAIN_HALL_WALKWAYS) add(walk.points, walk.width);
  return out;
}

function segmentDistance(x, z, { a, b }) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

/** Signed distance to a convex or concave ring: negative inside. */
export function ringDistance(x, z, ring) {
  let best = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    best = Math.min(best, segmentDistance(x, z, { a, b }));
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside ? -best : best;
}

// The strip around the canal belongs to no lawn polygon but is planted too.
const [w0, e0, e1, w1] = canalPool();
const reach = (from, to, d) => { const l = Math.hypot(from.x - to.x, from.z - to.z); return { x: from.x + (from.x - to.x) / l * d, z: from.z + (from.z - to.z) / l * d }; };
const BANKS = Object.freeze([reach(reach(w0, w1, 9.5), reach(e0, e1, 9.5), 2), reach(reach(e0, e1, 9.5), reach(w0, w1, 9.5), 2),
  reach(reach(e1, e0, 3), reach(w1, w0, 3), 2), reach(reach(w1, w0, 3), reach(e1, e0, 3), 2)]);
const nearCanal = (x, z) => ringDistance(x, z, BANKS) < 0;

export function zoneLamps(zone = ANIME_CANAL_ZONE) {
  const { minX, minZ, size } = zone.map;
  return CAMPUS_NIGHT_LAMPS.filter(({ head }) => head && head.x > minX && head.x < minX + size && head.z > minZ && head.z < minZ + size);
}

/**
 * RGBA bytes: R path edge distance, G foot shade under trees, B grass height,
 * A light pools of the street lamps.
 */
export function paintZoneMap({ resolution = 512, trees = [], zone = ANIME_CANAL_ZONE } = {}) {
  const { minX, minZ, size } = zone.map, step = size / resolution;
  const data = new Uint8Array(resolution * resolution * 4);
  const lamps = zoneLamps(zone), lawns = SITE_FEATURES.filter(feature => feature.kind === 'lawn').map(feature => feature.vertices);
  const paths = new Float32Array(resolution * resolution).fill(PATH_RANGE);
  const foot = new Float32Array(resolution * resolution);
  const glow = new Float32Array(resolution * resolution);
  const each = (x0, z0, x1, z1, visit) => {
    const i0 = Math.max(0, Math.floor((x0 - minX) / step)), i1 = Math.min(resolution - 1, Math.ceil((x1 - minX) / step));
    const j0 = Math.max(0, Math.floor((z0 - minZ) / step)), j1 = Math.min(resolution - 1, Math.ceil((z1 - minZ) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++)
      visit(j * resolution + i, minX + (i + .5) * step, minZ + (j + .5) * step);
  };
  for (const segment of pathSegments()) {
    const reach = segment.half + PATH_RANGE;
    each(Math.min(segment.a.x, segment.b.x) - reach, Math.min(segment.a.z, segment.b.z) - reach,
      Math.max(segment.a.x, segment.b.x) + reach, Math.max(segment.a.z, segment.b.z) + reach, (k, x, z) => {
        paths[k] = Math.min(paths[k], segmentDistance(x, z, segment) - segment.half);
      });
  }
  for (const { x: cx, z: cz } of trees) each(cx - 2.4, cz - 2.4, cx + 2.4, cz + 2.4, (k, x, z) => {
    const d = Math.hypot(x - cx, z - cz);
    foot[k] = Math.max(foot[k], .55 * clamp01(1 - d / 2.4) + .45 * clamp01(1 - d / .7));
  });
  for (const { head } of lamps) each(head.x - 11, head.z - 11, head.x + 11, head.z + 11, (k, x, z) => {
    const d = Math.hypot(x - head.x, z - head.z) / 11;
    glow[k] = Math.min(1, glow[k] + (d < 1 ? (1 - d * d) ** 2 * .78 : 0));
  });
  for (let j = 0; j < resolution; j++) for (let i = 0; i < resolution; i++) {
    const k = j * resolution + i, x = minX + (i + .5) * step, z = minZ + (j + .5) * step;
    data[k * 4] = Math.round(clamp01(paths[k] / PATH_RANGE * .5 + .5) * 255);
    data[k * 4 + 1] = Math.round(foot[k] * 255);
    const grass = lawns.some(ring => ringDistance(x, z, ring) < 0) || nearCanal(x, z);
    data[k * 4 + 2] = grass ? Math.max(2, Math.round(clamp01((campusReliefHeight(x, z) + .018) / HEIGHT_RANGE) * 255)) : 0;
    data[k * 4 + 3] = Math.round(glow[k] * 255);
  }
  return data;
}

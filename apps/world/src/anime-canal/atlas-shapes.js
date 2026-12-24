import { EXTERIOR_WORLD_BOUNDS as WORLD_BOUNDS } from '../world-exterior-bounds.js';

// Outlines for the maps of the look, written small: scripts/bake-anime-atlas.mjs
// packs them, atlas.js unpacks them. Rings are open lists of [x, z] pairs.

export const ATLAS_STEP = .2;      // campus units; every step between two corners fits a byte

/** What the full map shows: a square, so that nothing is stretched, as wide as the campus one can walk on. */
const SIDE = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, MIDDLE = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2;
export const ATLAS_BOUNDS = Object.freeze({ minX: WORLD_BOUNDS.minX, maxX: WORLD_BOUNDS.maxX, minZ: MIDDLE - SIDE / 2, maxZ: MIDDLE + SIDE / 2 });
/** The map is drawn a little wider, up to the rim of its frame and beyond. */
const MARGIN = 40;
export const ATLAS_SHEET = Object.freeze({ minX: ATLAS_BOUNDS.minX - MARGIN, minZ: ATLAS_BOUNDS.minZ - MARGIN, side: SIDE + MARGIN * 2 });

const FAR = 127, START = 4;

const letters = bytes => { let out = ''; for (let i = 0; i < bytes.length; i += 4096) out += String.fromCharCode(...bytes.slice(i, i + 4096)); return btoa(out); };

/** Each ring: how many bytes follow, the first corner (two 16 bit numbers), then one step per corner. Long sides take several steps. */
export function packRings(rings) {
  const bytes = [];
  for (const ring of rings) {
    const corners = ring.map(([x, z]) => [Math.round(x / ATLAS_STEP), Math.round(z / ATLAS_STEP)]), steps = [];
    corners.slice(1).forEach(([x, z], i) => {
      const [dx, dz] = [x - corners[i][0], z - corners[i][1]], parts = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / FAR);
      for (let k = 0; k < parts; k++) steps.push(Math.round(dx * (k + 1) / parts) - Math.round(dx * k / parts), Math.round(dz * (k + 1) / parts) - Math.round(dz * k / parts));
    });
    if (steps.length < 4) continue;
    bytes.push(steps.length & 255, steps.length >> 8, corners[0][0] & 255, corners[0][0] >> 8 & 255, corners[0][1] & 255, corners[0][1] >> 8 & 255, ...steps.map(v => v & 255));
  }
  return letters(bytes);
}

export function unpackRings(text) {
  const bytes = Uint8Array.from(atob(text), letter => letter.charCodeAt(0)), view = new DataView(bytes.buffer), rings = [];
  for (let at = 0; at < bytes.length;) {
    const many = view.getUint16(at, true);
    let x = view.getInt16(at + 2, true), z = view.getInt16(at + START, true);
    const ring = [[x * ATLAS_STEP, z * ATLAS_STEP]];
    at += 6;
    for (const end = at + many; at < end; at += 2) { x += view.getInt8(at); z += view.getInt8(at + 1); ring.push([x * ATLAS_STEP, z * ATLAS_STEP]); }
    rings.push(ring);
  }
  return rings;
}

/** A line without the corners that lie nearer than `slack` to the way past them; both ends stay. */
export function thinned(line, slack) {
  const keep = new Uint8Array(line.length), open = [[0, line.length - 1]];
  keep[0] = keep[line.length - 1] = 1;
  while (open.length) {
    const [from, to] = open.pop(), [ax, az] = line[from], dx = line[to][0] - ax, dz = line[to][1] - az, long = dx * dx + dz * dz || 1;
    let far = slack, at = 0;
    for (let i = from + 1; i < to; i++) {
      const px = line[i][0] - ax, pz = line[i][1] - az, t = Math.min(1, Math.max(0, (px * dx + pz * dz) / long)), away = Math.hypot(px - dx * t, pz - dz * t);
      if (away > far) { far = away; at = i; }
    }
    if (at) { keep[at] = 1; open.push([from, at], [at, to]); }
  }
  return line.filter((_, i) => keep[i]);
}

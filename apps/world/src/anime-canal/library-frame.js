import { BUILDINGS } from '../basic-campus.js';
import { wallFrom } from './building-shapes.js';

// The frame in which the grounds around 정석학술정보관 are laid out: `u` runs along its front from the south-western corner that the open
// map has, `v` out to the road. One unit is about two metres. Heights count from the lawns beside the canal.

const OWN = BUILDINGS.find(({ id }) => id === 'bldg_jungseok').vertices;
export const LIBRARY_LINE = wallFrom(OWN[11], OWN[4]);
const { along, out } = LIBRARY_LINE, by = (u, v) => Object.freeze([along.x * u + out.x * v, along.z * u + out.z * v]);
export const frontAt = (u, v) => LIBRARY_LINE.at(u, v);
export function frontOf(x, z) {
  const dx = x - OWN[11].x, dz = z - OWN[11].z;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}
/** Eight aerial photographs show the house nearly ten metres north of its place in the open map, and its doors in the middle of the glass. With the hills of the look it stands there: how far both move, east and north, and the outline. */
export const HOUSE_MOVE = by(4.6, -1.35), DOOR_MOVE = by(3.76, -1.35);
export const LIBRARY_RING = Object.freeze(OWN.map(({ x, z }) => Object.freeze({ x: x + HOUSE_MOVE[0], z: z + HOUSE_MOVE[1] })));
/** Where the maps mark it. */
export const HOUSE_MIDDLE = Object.freeze(Object.fromEntries(['x', 'z'].map(k => [k, LIBRARY_RING.reduce((sum, p) => sum + p[k], 0) / LIBRARY_RING.length])));
/** Rings in the frame of the front as [x, z] pairs. */
export const frontRing = points => points.map(([u, v]) => { const { x, z } = frontAt(u, v); return [x, z]; });

export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };
/** Between stations [place, value], level beyond the first and the last. */
export const between = (stations, at) => {
  const k = stations.findIndex(([place]) => place >= at);
  if (k < 1) return stations[k < 0 ? stations.length - 1 : 0][1];
  const [[a, low], [b, high]] = [stations[k - 1], stations[k]];
  return mix(low, high, (at - a) / (b - a));
};
/** The four corners of a wall `half` to both sides of a line. */
export const thick = ([u0, v0], [u1, v1], half) => { const long = Math.hypot(u1 - u0, v1 - v0), a = (v1 - v0) / long * half, b = (u1 - u0) / long * half; return [[u0 + a, v0 - b], [u1 + a, v1 - b], [u1 - a, v1 + b], [u0 - a, v0 + b]]; };

/** Hills as they are drawn: flat triangles between points one unit apart, every square cut from its low corner to its high one. */
export function facetted(heightAt) {
  const known = new Map(), corner = (x, z) => { const key = x * 4096 + z; let height = known.get(key); if (height === undefined) known.set(key, height = heightAt(x, z)); return height; };
  return (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, low = corner(i, j), high = corner(i + 1, j + 1), side = a > b ? corner(i + 1, j) : corner(i, j + 1);
    return low + Math.max(a, b) * (side - low) + Math.min(a, b) * (high - side);
  };
}

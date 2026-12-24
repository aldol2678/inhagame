import { BUILDINGS } from '../basic-campus.js';
import { wallFrom } from './building-shapes.js';

// The frame in which the grounds around 정석학술정보관 are laid out: `u` runs along
// its front from the south-western corner, `v` out to the road before it. One unit
// is about two metres. Heights count from the lawns beside the canal.

export const LIBRARY_RING = BUILDINGS.find(({ id }) => id === 'bldg_jungseok').vertices;
/** The front of the house: `at(u, v)`. */
export const LIBRARY_LINE = wallFrom(LIBRARY_RING[11], LIBRARY_RING[4]);
export const frontAt = (u, v) => LIBRARY_LINE.at(u, v);
export function frontOf(x, z) {
  const { along, out } = LIBRARY_LINE, dx = x - LIBRARY_RING[11].x, dz = z - LIBRARY_RING[11].z;
  return [dx * along.x + dz * along.z, dx * out.x + dz * out.z];
}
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

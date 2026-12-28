// Writes what the bake scripts make as few bytes. The game reads it with the functions named beside each of these; the
// tests send every list there and back.
import { ATLAS_STEP } from '../src/anime-canal/atlas-shapes.js';
import { CAR_COLOURS, CAR_KINDS } from '../src/anime-canal/car-list.js';
import { cornersOf, LIFT_STEP, walkLeaves } from '../src/anime-canal/lift-field.js';
import { LEAF_COLOURS } from '../src/anime-canal/plant-list.js';
import { PLANT_KINDS } from '../src/anime-canal/plant-shapes.js';

const BYTES = 8, PLACE = 1 / 64;      // of a plant or a car; steps of its place

/**
 * Eight bytes for each plant, read by unpackPlants() of plant-list.js.
 * @param {{ kind: string, colour: string, x: number, z: number, size: number, yaw: number }[]} plants
 */
export function packPlants(plants) {
  const bytes = new Uint8Array(plants.length * BYTES), view = new DataView(bytes.buffer);
  plants.forEach(({ kind, colour, x, z, size, yaw }, i) => {
    const at = i * BYTES;
    view.setInt16(at, Math.round(x / PLACE), true); view.setInt16(at + 2, Math.round(z / PLACE), true);
    bytes[at + 4] = PLANT_KINDS.indexOf(kind); bytes[at + 5] = LEAF_COLOURS.indexOf(colour);
    bytes[at + 6] = Math.round(size * 100); bytes[at + 7] = Math.round(yaw / (Math.PI * 2) * 256) & 255;
  });
  return bytes;
}

/** Eight bytes for each car: place, turn, kind and colour, read by unpackCars() of car-list.js. */
export function packCars(cars) {
  const data = new DataView(new ArrayBuffer(cars.length * BYTES));
  cars.forEach(({ x, z, yaw, kind, colour }, i) => {
    const at = i * BYTES;
    data.setInt16(at, Math.round(x / PLACE)); data.setInt16(at + 2, Math.round(z / PLACE)); data.setUint16(at + 4, Math.round(yaw / (2 * Math.PI / 65536)) & 65535);
    data.setUint8(at + 6, CAR_KINDS.findIndex(({ name }) => name === kind)); data.setUint8(at + 7, CAR_COLOURS.indexOf(colour));
  });
  return new Uint8Array(data.buffer);
}

/** Packs a filled height field: one bit per square of the tree, then each new corner once. Read by unpackSteps() of lift-field.js. */
export function packLift(heights, leaves) {
  const wanted = new Set(leaves.map(([i, j, size]) => `${i},${j},${size}`));
  const bits = [], corners = [], seen = new Set();
  walkLeaves((i, j, size) => { const leaf = wanted.has(`${i},${j},${size}`); bits.push(leaf ? 1 : 0); return leaf; }, (i, j, size) => {
    for (const at of cornersOf(i, j, size)) if (!seen.has(at)) { seen.add(at); corners.push(Math.round(heights[at] / LIFT_STEP)); }
  });
  const bytes = new Uint8Array(4 + Math.ceil(bits.length / 8) + corners.length * 2), view = new DataView(bytes.buffer);
  view.setUint32(0, bits.length, true);
  bits.forEach((bit, k) => { if (bit) bytes[4 + (k >> 3)] |= 1 << (k & 7); });
  corners.forEach((value, k) => view.setInt16(4 + Math.ceil(bits.length / 8) + k * 2, value, true));
  return bytes;
}

const FAR = 127;      // the longest step that fits a byte
const letters = bytes => { let out = ''; for (let i = 0; i < bytes.length; i += 4096) out += String.fromCharCode(...bytes.slice(i, i + 4096)); return btoa(out); };

/**
 * Outlines as letters, read by unpackRings() of atlas-shapes.js. Each ring: how many bytes follow, the first corner (two
 * 16 bit numbers), then one step per corner. Long sides take several steps.
 */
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

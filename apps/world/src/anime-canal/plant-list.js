import { campusReliefHeight } from '../campus-relief.js';
import { hallApproachHeight } from '../main-hall-approach.js';
import { ANIME_CANAL_LEAVES } from './palette.js';
import { PLANT_KINDS, PLANT_SHAPES, lumpsOf } from './plant-shapes.js';
import { bankSoil } from './pond-bank.js';
import { hillSoil } from './raised-ground.js';

// Every plant of the campus as eight bytes: where it stands, what it is, how
// large, which colour, how it is turned. The list is made by
// scripts/bake-anime-plants.mjs; here it is only written and read.

export const LEAF_COLOURS = Object.freeze(Object.keys(ANIME_CANAL_LEAVES));
const BYTES = 8, PLACE = 1 / 64, SIZE = 1 / 100;      // steps of a place and of a size

/** @param {{ kind: string, colour: string, x: number, z: number, size: number, yaw: number }[]} plants */
export function packPlants(plants) {
  const bytes = new Uint8Array(plants.length * BYTES), view = new DataView(bytes.buffer);
  plants.forEach(({ kind, colour, x, z, size, yaw }, i) => {
    const at = i * BYTES;
    view.setInt16(at, Math.round(x / PLACE), true); view.setInt16(at + 2, Math.round(z / PLACE), true);
    bytes[at + 4] = PLANT_KINDS.indexOf(kind); bytes[at + 5] = LEAF_COLOURS.indexOf(colour);
    bytes[at + 6] = Math.round(size / SIZE); bytes[at + 7] = Math.round(yaw / (Math.PI * 2) * 256) & 255;
  });
  return bytes;
}

export function unpackPlants(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Array.from({ length: bytes.length / BYTES }, (_, i) => {
    const at = i * BYTES;
    return {
      x: view.getInt16(at, true) * PLACE, z: view.getInt16(at + 2, true) * PLACE, kind: PLANT_KINDS[bytes[at + 4]], colour: LEAF_COLOURS[bytes[at + 5]],
      size: bytes[at + 6] * SIZE, yaw: bytes[at + 7] / 256 * Math.PI * 2
    };
  });
}

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Adds what drawing needs: the ground of the game under each plant, the bank before 본관, a terrace or, where the look draws the ground at `groundAt`, the bank of 인경호, and a number of its own. */
export function growPlants(plants, { hills = true, groundAt = null } = {}) {
  return plants.map(plant => Object.freeze({ ...plant, y: (hills ? hillSoil(plant.x, plant.z) ?? (groundAt && bankSoil(plant.x, plant.z, groundAt)) : null) ?? Math.max(campusReliefHeight(plant.x, plant.z), hallApproachHeight(plant.x, plant.z)), tint: hash(plant.z, plant.x), radius: PLANT_SHAPES[plant.kind].crown.radius * plant.size }));
}

/** The leaf clouds of one plant in campus space, y above its own ground; at most `count`, larger ones where there are more. */
export function cloudsOf({ kind, x, z, size, yaw }, count = Infinity) {
  const c = Math.cos(yaw) * size, s = Math.sin(yaw) * size;
  return lumpsOf(PLANT_SHAPES[kind].pads, count).map(([px, py, pz, r, v]) => ({ x: x + px * c + pz * s, y: py * size, z: z - (-px * s + pz * c), r: r * size, v: v * size }));
}

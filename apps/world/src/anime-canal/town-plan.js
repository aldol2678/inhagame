import { growPlants } from './plant-list.js';

// What lies around the campus. The real neighbourhood is a town of low houses
// with coloured roofs and a few blocks of flats; the houses here are invented,
// only their kind, size and colours follow the aerial photographs. They stand
// beyond the edge of the terrain, where nobody can walk.

/** The terrain of the campus, the height of the land far away from it, and how far out the land is a mesh. */
export const LAND = Object.freeze({ minX: -192, maxX: 320, minZ: -192, maxZ: 256, level: 1.4, settle: 118, reach: 128 });
/** The streets run like 소성로: directions of the two axes, size of a block with its street, half the street. */
export const STREETS = Object.freeze({ u: Object.freeze([.8729, -.4879]), v: Object.freeze([.4879, .8729]), pitch: Object.freeze([31, 25]), half: 2.1 });

const { minX, maxX, minZ, maxZ, level, settle, reach } = LAND;
const smooth = t => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
/** How far a place lies outside the terrain. */
export const beyond = (x, z) => Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));

/** Height of the land: the edge of the terrain goes over into one level. */
export function landHeight(x, z, heightAt) {
  const away = beyond(x, z);
  return away ? heightAt(x, z) + (level - heightAt(x, z)) * smooth(away / settle) : heightAt(x, z);
}

const WALLS = ['#efe8d8', '#e3dccd', '#f1eee6', '#cfa68c', '#bf806a', '#d9cdb9', '#c9c6c0'];
const ROOFS = ['#7fb593', '#7fb593', '#b9bbba', '#c9c4ba', '#c46f55', '#6a9bc4', '#ebe7dc', '#a9654f'];
const FLATS = ['#f4f1ea', '#eceae6', '#efe6d6'];
/** Directions, seen from the campus, in which flats rise: from, to in degrees (0 = east, 90 = north). */
const TOWERS = [[118, 262], [286, 322]];

function dice(seed) {
  let state = seed;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

/**
 * Houses as boxes: `gable` ones have a ridge along their longer side.
 * @returns {{ houses: {x:number, z:number, yaw:number, wide:number, deep:number, high:number, gable:boolean, wall:string, roof:string, seed:number}[], plants: object[] }}
 */
export function townPlan() {
  const random = dice(20261224), pick = list => list[Math.floor(random() * list.length)], houses = [], greens = [];
  const { u, v, pitch, half } = STREETS, far = 700, yaw = Math.atan2(-u[1], u[0]);
  const place = (a, b) => [a * u[0] + b * v[0], a * u[1] + b * v[1]];
  const middle = [(minX + maxX) / 2, (minZ + maxZ) / 2], wide = pitch[0] - half * 2, deep = pitch[1] - half * 2;
  for (let i = Math.floor(-far / pitch[0]); i < far / pitch[0]; i++) for (let j = Math.floor(-far / pitch[1]); j < far / pitch[1]; j++) {
    const a = (i + .5) * pitch[0], b = (j + .5) * pitch[1], [x, z] = place(a, b);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => place(a + p * wide / 2, b + q * deep / 2));
    if (Math.min(...corners.map(([p, q]) => beyond(p, q))) < 6 || beyond(x, z) > reach - 4) continue;
    const turn = (Math.atan2(z - middle[1], x - middle[0]) * 180 / Math.PI + 360) % 360, kind = random();
    if (beyond(x, z) > 48 && kind < .34 && TOWERS.some(([from, to]) => turn > from && turn < to)) {
      const high = 26 + random() * 14, wall = pick(FLATS);
      for (const side of [-1, 1]) {
        const [p, q] = place(a + (random() - .5) * 3, b + side * deep * .27);
        houses.push({ x: p, z: q, yaw, wide: 17 + random() * 6, deep: 5.4, high: high * (.9 + random() * .15), gable: false, wall, roof: '#cfccc4', seed: random() });
      }
      continue;
    }
    if (kind > .93) {                                       // a small park
      for (let k = 0; k < 3; k++) { const [p, q] = place(a + (k - 1) * 8.5, b + (random() - .5) * 6); greens.push({ kind: 'copse', colour: pick(['leaf', 'amber', 'olive', 'moss']), x: p, z: q, size: .62 + random() * .2, yaw: random() * 6.28 }); }
      continue;
    }
    const columns = random() < .55 ? 3 : 4;
    for (let column = 0; column < columns; column++) for (const side of [-1, 1]) {
      const lot = wide / columns, [p, q] = place(a - wide / 2 + (column + .5) * lot, b + side * deep * .25);
      if (random() < .07) { greens.push({ kind: 'round', colour: pick(['gold', 'leaf', 'amber', 'olive', 'rust']), x: p, z: q, size: 1 + random() * .5, yaw: random() * 6.28 }); continue; }
      const gable = random() < .30, high = gable ? 2.6 + random() * 1.6 : 3.9 + Math.floor(random() * 3.4) * 1.4;
      houses.push({ x: p, z: q, yaw, wide: lot - 1.3 - random() * 1.2, deep: deep / 2 - 1.5 - random() * 2, high, gable, wall: pick(WALLS), roof: pick(ROOFS), seed: random() });
    }
  }
  return { houses, plants: growPlants(greens) };
}

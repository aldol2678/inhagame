import { BUILDINGS, HALL_FRONT } from '../basic-campus.js';
import { HALL_FOUNDATION_HEIGHT } from '../main-hall-approach.js';
import { ANIME_CANAL_LEAVES } from './palette.js';
import { cloudsOf } from './plant-list.js';
import { CANAL_FRAME, toCanal } from './pool-frame.js';
import { finish } from './steps.js';

// What stands beside the water, seen from the side, as two long strips. The
// canal mirrors these instead of drawing the campus a second time.

export const MIRROR = Object.freeze({ width: 1024, rowHeight: 96, halfSpan: 48, height: 6.4, plane: 3.6 });

/** The front of the main hall in canal coordinates, read from the building itself. */
const ends = [HALL_FRONT.a, HALL_FRONT.b].map(({ x, z }) => toCanal(x, z)), hall = BUILDINGS.find(({ id }) => id === 'bldg_01');
export const HALL_MIRROR = Object.freeze({
  along: (ends[0].a + ends[1].a) / 2, middle: (ends[0].b + ends[1].b) / 2,
  half: HALL_FRONT.length / 2 + .3, wings: 27.3,                             // the front, then the plain wings
  column: (HALL_FRONT.length - 1) / 8,                                      // nine columns
  sill: HALL_FOUNDATION_HEIGHT + 1.55, floor: 2.25,                          // middle of the first window row, next row
  roof: HALL_FOUNDATION_HEIGHT + 10.97, wingRoof: HALL_FOUNDATION_HEIGHT + hall.height
});

// Ripples draw every mirrored thing out towards the eye; what stands on the bank most of all.
const BANK = 3, BANK_STRETCH = 1.35, STRETCH = 1.15;
const LEAF_REACH = 1.22;     // leaves stand out from the pads they grow on
const TUFTS = 7;             // small bumps around each pad, so the outline stays leafy

const clamp01 = value => Math.min(1, Math.max(0, value));

/** RGBA rows, west bank first. R tone, G autumn colour, B lamp light, A cover. */
export function* mirrorSteps({ plants, lamps }) {
  const { width, rowHeight, halfSpan, height } = MIRROR, data = new Uint8Array(width * rowHeight * 2 * 4);
  const stepA = halfSpan * 2 / width, stepY = height / rowHeight;
  const put = (row, a, y, ra, ry, shade) => {
    const i0 = Math.max(0, Math.floor((a - ra + halfSpan) / stepA)), i1 = Math.min(width - 1, Math.ceil((a + ra + halfSpan) / stepA));
    const j0 = Math.max(0, Math.floor((y - ry) / stepY)), j1 = Math.min(rowHeight - 1, Math.ceil((y + ry) / stepY));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const u = ((i + .5) * stepA - halfSpan - a) / ra, v = ((j + .5) * stepY - y) / ry;
      const cover = clamp01((1 - Math.max(Math.abs(u), Math.abs(v)) * (shade.box ? 1 : 0) - (shade.box ? 0 : Math.hypot(u, v))) * Math.min(ra / stepA, ry / stepY) + .5);
      if (cover <= 0) continue;
      // Row 0 of the strip is the top of the picture.
      const k = ((row * rowHeight) + (rowHeight - 1 - j)) * width + i, value = shade.tone(u, v);
      data[k * 4] = Math.round(data[k * 4] + (clamp01(value) * 255 - data[k * 4]) * cover);
      data[k * 4 + 1] = Math.round(data[k * 4 + 1] + (shade.warm * 255 - data[k * 4 + 1]) * cover);
      data[k * 4 + 2] = Math.round(data[k * 4 + 2] + (shade.lamp * 255 - data[k * 4 + 2]) * cover);
      data[k * 4 + 3] = Math.max(data[k * 4 + 3], Math.round(cover * 255));
    }
  };
  const things = [];
  // Seen from the middle of the water, things further away are smaller in the mirror.
  const smaller = b => Math.min(1.25, MIRROR.plane / Math.abs(b));
  for (const plant of plants) {
    const { a, b } = toCanal(plant.x, plant.z), side = Math.abs(b) - CANAL_FRAME.halfWidth;
    if (side > 24 || Math.abs(a) > halfSpan + 3) continue;
    things.push({ row: b < 0 ? 0 : 1, a, distance: side, scale: smaller(b), tall: smaller(b) * (side < BANK ? BANK_STRETCH : STRETCH), plant });
  }
  for (const { pole, head } of lamps) {
    const { a, b } = toCanal(pole.x, pole.z), side = Math.abs(b) - CANAL_FRAME.halfWidth;
    if (side < 1 || side > 14) continue;
    things.push({ row: b < 0 ? 0 : 1, a, distance: side, scale: smaller(b), lamp: head });
  }
  things.sort((p, q) => q.distance - p.distance);
  for (const [n, { row, a, scale, tall, plant, lamp }] of things.entries()) {
    if (n % 12 === 11) yield;
    if (lamp) {
      const top = lamp.y * scale, wide = top / 4.5;                            // drawn after the lamp model, see lamps.js
      put(row, a, top / 2, .07, top / 2, { box: true, tone: () => .95, warm: 0, lamp: 0 });
      for (const side of [-1, 1]) {
        for (let turn = 0; turn < Math.PI; turn += .1) put(row, a + side * .385 * (1 + Math.cos(turn)) * wide, top - (.4 - .385 * Math.sin(turn)) * wide, .07, .07, { tone: () => .95, warm: 0, lamp: 0 });
        put(row, a + side * .77 * wide, top - .65 * wide, .26 * wide, .26 * wide, { tone: () => 1, warm: 0, lamp: 1 });
      }
      continue;
    }
    const colour = ANIME_CANAL_LEAVES[plant.colour], warm = parseInt(colour.slice(1, 3), 16) > parseInt(colour.slice(3, 5), 16) ? 1 : 0;
    put(row, a, .8 * plant.size * tall, .13 * plant.size * scale, .9 * plant.size * tall, { box: true, tone: () => .12, warm, lamp: 0 });
    const clouds = cloudsOf(plant).sort((p, q) => p.y - q.y), crown = Math.max(...clouds.map(({ y, v }) => y + v));
    for (const cloud of clouds) {
      const high = clamp01(cloud.y / crown), x = a + (toCanal(cloud.x, cloud.z).a - a) * scale * 1.12, y = cloud.y * tall, wide = cloud.r * LEAF_REACH * scale, up = cloud.v * 1.15 * tall;
      const leaf = (base, lift) => ({ tone: (u, v) => base + high * .16 + clamp01(v * lift + .5) ** 2 * .46, warm, lamp: 0 });
      for (let i = 0; i < TUFTS; i++) {
        const turn = (i + plant.tint + cloud.r) / TUFTS * Math.PI * 2, size = .26 + .10 * Math.sin(i * 5.1 + cloud.x * 3.7);
        put(row, x + Math.cos(turn) * wide * .92, y + Math.sin(turn) * up * .86, wide * size, Math.max(up * size, wide * size * .8), leaf(.12, .3));
      }
      put(row, x, y, wide, up, leaf(.16, .5));
    }
  }
  return data;
}
export const paintMirror = things => finish(mirrorSteps(things));

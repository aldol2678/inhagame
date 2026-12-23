import { BUILDINGS, HALL_FRONT } from '../basic-campus.js';
import { HALL_FOUNDATION_HEIGHT } from '../main-hall-approach.js';
import { CANAL_FRAME, toCanal } from './pool-frame.js';

// What stands beside the water, seen from the side, as two long strips. The
// canal mirrors these instead of drawing the campus a second time.

export const MIRROR = Object.freeze({ width: 1024, rowHeight: 96, halfSpan: 48, height: 9.6, plane: 12.7 });

/** The front of the main hall in canal coordinates, read from the building itself. */
const ends = [HALL_FRONT.a, HALL_FRONT.b].map(({ x, z }) => toCanal(x, z)), hall = BUILDINGS.find(({ id }) => id === 'bldg_01');
export const HALL_MIRROR = Object.freeze({
  along: (ends[0].a + ends[1].a) / 2, middle: (ends[0].b + ends[1].b) / 2,
  half: HALL_FRONT.length / 2 + .3, wings: 27.3,                             // the front, then the plain wings
  column: (HALL_FRONT.length - 1) / 8,                                      // nine columns
  sill: HALL_FOUNDATION_HEIGHT + 1.55, floor: 2.25,                          // middle of the first window row, next row
  roof: HALL_FOUNDATION_HEIGHT + 10.97, wingRoof: HALL_FOUNDATION_HEIGHT + hall.height
});

// Ripples draw every mirrored thing out towards the eye. The real pines stand on
// the bank right above the water; here the path lies between, and this stretch
// brings their dark shapes back into the pool, each one still below its tree.
const FRONT_ROW = 12, RIPPLE_STRETCH = 2.2;
const LEAF_REACH = 1.22;     // leaves stand out from the pads they grow on
const TUFTS = 7;             // small bumps around each pad, so the outline stays leafy

const clamp01 = value => Math.min(1, Math.max(0, value));

/** RGBA rows, west bank first. R tone, G autumn colour, B lamp light, A cover. */
export function paintMirror({ trees, lamps }) {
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
  for (const tree of trees) {
    const { a, b } = toCanal(tree.x, tree.z), side = Math.abs(b) - CANAL_FRAME.halfWidth;
    if (side > 24 || Math.abs(a) > halfSpan + 3) continue;
    // Trees behind the first row look smaller from the water.
    const scale = Math.min(1.1, (MIRROR.plane - CANAL_FRAME.halfWidth) / side);
    things.push({ row: b < 0 ? 0 : 1, a, distance: side, scale, tall: scale * (side < FRONT_ROW ? RIPPLE_STRETCH : 1.3), tree });
  }
  for (const { pole, head } of lamps) {
    const { a, b } = toCanal(pole.x, pole.z), side = Math.abs(b) - CANAL_FRAME.halfWidth;
    if (side < 1 || side > 14) continue;
    things.push({ row: b < 0 ? 0 : 1, a, distance: side, scale: Math.min(1.6, (MIRROR.plane - CANAL_FRAME.halfWidth) / side), lamp: head });
  }
  things.sort((p, q) => q.distance - p.distance);
  for (const { row, a, scale, tall, tree, lamp } of things) {
    if (lamp) {
      put(row, a, lamp.y * scale / 2, .10, lamp.y * scale / 2, { box: true, tone: () => .95, warm: 0, lamp: 0 });
      for (const side of [-1, 1]) {                                          // the two arms and globes of the lamp model
        for (let turn = 0; turn < Math.PI; turn += .1) put(row, a + side * .32 * (1 + Math.cos(turn)) * scale, (lamp.y - .22 + .46 * Math.sin(turn)) * scale, .09, .09, { tone: () => .95, warm: 0, lamp: 0 });
        put(row, a + side * .64 * scale, (lamp.y - .45) * scale, .2 * scale, .2 * scale, { tone: () => 1, warm: 0, lamp: 1 });
      }
      continue;
    }
    const warm = tree.shape === 'maple' ? 1 : 0;
    put(row, a, .8 * tall, .13 * scale, .9 * tall, { box: true, tone: () => .12, warm, lamp: 0 });
    for (const pad of [...tree.pads].sort((p, q) => p.y - q.y)) {
      const at = toCanal(pad.x, pad.z).a, high = clamp01((pad.y - tree.y - 1) / 2.4);
      const x = a + (at - a) * scale * 1.12, y = tree.y + (pad.y - tree.y) * tall, wide = pad.r * LEAF_REACH * scale, up = pad.v * 1.15 * tall;
      const leaf = (base, lift) => ({ tone: (u, v) => base + high * .16 + clamp01(v * lift + .5) ** 2 * .46, warm, lamp: 0 });
      for (let i = 0; i < TUFTS; i++) {
        const turn = (i + tree.tint + pad.r) / TUFTS * Math.PI * 2, size = .26 + .10 * Math.sin(i * 5.1 + pad.x * 3.7);
        put(row, x + Math.cos(turn) * wide * .92, y + Math.sin(turn) * up * .86, wide * size, Math.max(up * size, wide * size * .8), leaf(.12, .3));
      }
      put(row, x, y, wide, up, leaf(.16, .5));
    }
  }
  return data;
}
